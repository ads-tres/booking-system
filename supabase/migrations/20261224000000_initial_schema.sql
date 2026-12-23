-- Step 2: initial schema for the booking system.
-- Run this in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.
--
-- Security model:
--   * Owners read and change only their own business, services, hours and bookings (RLS).
--   * The public can read businesses, active services and working hours.
--   * The public never touches the bookings table directly. Customers book through
--     create_booking(), which checks the service, the working hours and the time,
--     and computes the end time itself so it cannot be faked.
--   * The database itself refuses overlapping bookings (exclusion constraint).

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.businesses (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null unique references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 2 and 80),
  slug        text not null unique
              check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 40),
  phone       text check (phone is null or phone ~ '^\+?[0-9 ]{7,20}$'),
  address     text check (address is null or char_length(address) <= 200),
  timezone    text not null default 'Africa/Addis_Ababa',
  created_at  timestamptz not null default now()
);

create table public.services (
  id                uuid primary key default gen_random_uuid(),
  business_id       uuid not null references public.businesses (id) on delete cascade,
  name              text not null check (char_length(name) between 1 and 80),
  price             integer not null check (price >= 0),          -- whole ETB
  duration_minutes  integer not null check (duration_minutes between 5 and 480),
  is_active         boolean not null default true,
  created_at        timestamptz not null default now()
);
create index services_business_id_idx on public.services (business_id);

create table public.working_hours (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses (id) on delete cascade,
  day_of_week  smallint not null check (day_of_week between 0 and 6),  -- 0 = Sunday
  open_time    time,
  close_time   time,
  is_closed    boolean not null default false,
  unique (business_id, day_of_week),
  check (is_closed or (open_time is not null and close_time is not null and close_time > open_time))
);

create table public.bookings (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid not null references public.businesses (id) on delete cascade,
  service_id      uuid not null references public.services (id) on delete restrict,
  customer_name   text not null check (char_length(customer_name) between 2 and 80),
  customer_phone  text not null check (customer_phone ~ '^\+?[0-9 ]{7,20}$'),
  start_at        timestamptz not null,
  end_at          timestamptz not null,
  status          text not null default 'confirmed'
                  check (status in ('confirmed', 'cancelled', 'completed', 'no_show')),
  created_at      timestamptz not null default now(),
  check (end_at > start_at),
  -- No two active bookings of one business may overlap in time.
  constraint bookings_no_overlap exclude using gist (
    business_id with =,
    tstzrange(start_at, end_at) with &&
  ) where (status <> 'cancelled')
);
create index bookings_business_start_idx on public.bookings (business_id, start_at);

-- Validate the timezone name on write.
create function public.check_timezone() returns trigger
language plpgsql as $$
begin
  perform now() at time zone new.timezone;
  return new;
exception when others then
  raise exception 'Unknown timezone: %', new.timezone using errcode = '22023';
end;
$$;

create trigger businesses_check_timezone
  before insert or update of timezone on public.businesses
  for each row execute function public.check_timezone();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.businesses    enable row level security;
alter table public.services      enable row level security;
alter table public.working_hours enable row level security;
alter table public.bookings      enable row level security;

-- Helper: is the current user the owner of this business?
create function public.is_business_owner(b_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.businesses where id = b_id and owner_id = auth.uid()
  );
$$;

-- businesses
create policy "Anyone can view businesses"
  on public.businesses for select using (true);
create policy "Owners create their business"
  on public.businesses for insert to authenticated with check (owner_id = auth.uid());
create policy "Owners update their business"
  on public.businesses for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Owners delete their business"
  on public.businesses for delete to authenticated using (owner_id = auth.uid());

-- services
create policy "Anyone can view active services"
  on public.services for select using (is_active or public.is_business_owner(business_id));
create policy "Owners manage their services"
  on public.services for all to authenticated
  using (public.is_business_owner(business_id))
  with check (public.is_business_owner(business_id));

-- working_hours
create policy "Anyone can view working hours"
  on public.working_hours for select using (true);
create policy "Owners manage their working hours"
  on public.working_hours for all to authenticated
  using (public.is_business_owner(business_id))
  with check (public.is_business_owner(business_id));

-- bookings: owners only. No insert policy on purpose: customers use create_booking().
create policy "Owners view their bookings"
  on public.bookings for select to authenticated using (public.is_business_owner(business_id));
create policy "Owners update their bookings"
  on public.bookings for update to authenticated
  using (public.is_business_owner(business_id))
  with check (public.is_business_owner(business_id));

-- Owners may only change a booking's status, not who booked or when.
revoke update on public.bookings from anon, authenticated;
grant update (status) on public.bookings to authenticated;
revoke insert, delete on public.bookings from anon, authenticated;
-- The public has no reason to query bookings at all (they use the functions below).
revoke select on public.bookings from anon;

-- ---------------------------------------------------------------------------
-- Public functions
-- ---------------------------------------------------------------------------

-- Busy time ranges for a business, so the booking page can hide taken slots
-- without seeing who booked them.
create function public.get_busy_times(p_business_id uuid, p_from timestamptz, p_to timestamptz)
returns table (start_at timestamptz, end_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.start_at, b.end_at
  from public.bookings b
  where b.business_id = p_business_id
    and b.status <> 'cancelled'
    and b.start_at < p_to
    and b.end_at > p_from
    and p_to - p_from <= interval '62 days'
  order by b.start_at;
$$;

-- Create a booking. Checks everything on the server and returns the new booking id.
create function public.create_booking(
  p_service_id     uuid,
  p_start_at       timestamptz,
  p_customer_name  text,
  p_customer_phone text
) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare
  v_service    public.services%rowtype;
  v_business   public.businesses%rowtype;
  v_hours      public.working_hours%rowtype;
  v_end_at     timestamptz;
  v_local_start timestamp;
  v_local_end   timestamp;
  v_id         uuid;
begin
  select * into v_service from public.services where id = p_service_id and is_active;
  if not found then
    raise exception 'SERVICE_NOT_FOUND' using errcode = 'P0001';
  end if;

  select * into v_business from public.businesses where id = v_service.business_id;

  if p_start_at <= now() then
    raise exception 'SLOT_IN_PAST' using errcode = 'P0001';
  end if;
  if p_start_at > now() + interval '90 days' then
    raise exception 'SLOT_TOO_FAR' using errcode = 'P0001';
  end if;

  v_end_at      := p_start_at + make_interval(mins => v_service.duration_minutes);
  v_local_start := p_start_at at time zone v_business.timezone;
  v_local_end   := v_end_at   at time zone v_business.timezone;

  select * into v_hours from public.working_hours
  where business_id = v_business.id
    and day_of_week = extract(dow from v_local_start)::smallint;

  if not found
     or v_hours.is_closed
     or v_local_start::time < v_hours.open_time
     or v_local_end::date <> v_local_start::date
     or v_local_end::time > v_hours.close_time then
    raise exception 'OUTSIDE_WORKING_HOURS' using errcode = 'P0001';
  end if;

  begin
    insert into public.bookings (business_id, service_id, customer_name, customer_phone, start_at, end_at)
    values (v_business.id, v_service.id, trim(p_customer_name), trim(p_customer_phone), p_start_at, v_end_at)
    returning id into v_id;
  exception when exclusion_violation then
    raise exception 'SLOT_TAKEN' using errcode = 'P0001';
  end;

  return v_id;
end;
$$;

-- Details for the customer's confirmation page. The booking id is a random UUID,
-- so only the person who made the booking knows it.
create function public.get_booking_confirmation(p_booking_id uuid)
returns table (
  booking_id     uuid,
  business_name  text,
  business_phone text,
  business_address text,
  timezone       text,
  service_name   text,
  price          integer,
  start_at       timestamptz,
  end_at         timestamptz,
  status         text,
  customer_name  text
)
language sql stable security definer set search_path = public as $$
  select bk.id, b.name, b.phone, b.address, b.timezone, s.name, s.price,
         bk.start_at, bk.end_at, bk.status, bk.customer_name
  from public.bookings bk
  join public.businesses b on b.id = bk.business_id
  join public.services   s on s.id = bk.service_id
  where bk.id = p_booking_id;
$$;

revoke execute on function public.get_busy_times(uuid, timestamptz, timestamptz) from public;
revoke execute on function public.create_booking(uuid, timestamptz, text, text) from public;
revoke execute on function public.get_booking_confirmation(uuid) from public;
revoke execute on function public.is_business_owner(uuid) from public;

grant execute on function public.get_busy_times(uuid, timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.create_booking(uuid, timestamptz, text, text) to anon, authenticated;
grant execute on function public.get_booking_confirmation(uuid) to anon, authenticated;
grant execute on function public.is_business_owner(uuid) to anon, authenticated;

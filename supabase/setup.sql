-- Sets up the database, or brings it up to date. Safe to run again at any time: it skips
-- what has already run, and keeps all data.
-- Supabase dashboard -> SQL Editor -> New query -> paste all of it -> Run.
-- At the end, every row should say OK.
--
-- Made by build-setup.mjs from the files in migrations/. Change those, not this one.

begin;

do $step$ begin if not coalesce(to_regclass('public.bookings') is not null, false) then execute $migration$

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

$migration$; end if; end $step$;

do $step$ begin if not coalesce(to_regclass('public.closed_dates') is not null, false) then execute $migration$

-- Step 5: one optional break per day, and specific closed dates (holidays).
-- Run this in Supabase after the initial schema:
-- Dashboard -> SQL Editor -> New query -> paste -> Run.


-- ---------------------------------------------------------------------------
-- Breaks: an optional gap inside the working hours, for example 12:00-13:00
-- ---------------------------------------------------------------------------

alter table public.working_hours
  add column break_start time,
  add column break_end   time,
  add constraint working_hours_break_valid check (
    (break_start is null and break_end is null)
    or (
      break_start is not null and break_end is not null
      and open_time is not null and close_time is not null
      and break_start > open_time
      and break_end > break_start
      and break_end < close_time
    )
  );

-- ---------------------------------------------------------------------------
-- Closed dates: calendar dates in the business timezone
-- ---------------------------------------------------------------------------

create table public.closed_dates (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses (id) on delete cascade,
  closed_on    date not null,
  created_at   timestamptz not null default now(),
  unique (business_id, closed_on)
);

alter table public.closed_dates enable row level security;

create policy "Anyone can view closed dates"
  on public.closed_dates for select using (true);
create policy "Owners manage their closed dates"
  on public.closed_dates for all to authenticated
  using (public.is_business_owner(business_id))
  with check (public.is_business_owner(business_id));

-- ---------------------------------------------------------------------------
-- create_booking: same as before, and now also refuses closed dates and breaks.
-- "create or replace" keeps the existing permissions.
-- ---------------------------------------------------------------------------

create or replace function public.create_booking(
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

  -- A booking may end when the break starts, or start when it ends.
  if v_hours.break_start is not null
     and v_local_start::time < v_hours.break_end
     and v_local_end::time > v_hours.break_start then
    raise exception 'OUTSIDE_WORKING_HOURS' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.closed_dates
    where business_id = v_business.id and closed_on = v_local_start::date
  ) then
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

$migration$; end if; end $step$;

do $step$ begin if not coalesce(to_regprocedure('public.phone_key(text)') is not null, false) then execute $migration$

-- Step 7: at most 3 upcoming bookings per phone number at one business, and a booking
-- sent twice is only made once.
-- Run this in Supabase after 20261231000000_breaks_and_closed_dates.sql:
-- Dashboard -> SQL Editor -> New query -> paste -> Run.


-- The same phone can be written many ways: 0911234567, +251 911 234 567, 251911234567.
-- The last 9 digits are the same in all of them.
create function public.phone_key(p_phone text) returns text
language sql immutable set search_path = public as $$
  select right(regexp_replace(p_phone, '[^0-9]', '', 'g'), 9);
$$;

-- create_booking: same as before, plus the limit and the check for repeats.
create or replace function public.create_booking(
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
  v_phone      text := public.phone_key(p_customer_phone);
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

  -- A booking may end when the break starts, or start when it ends.
  if v_hours.break_start is not null
     and v_local_start::time < v_hours.break_end
     and v_local_end::time > v_hours.break_start then
    raise exception 'OUTSIDE_WORKING_HOURS' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.closed_dates
    where business_id = v_business.id and closed_on = v_local_start::date
  ) then
    raise exception 'OUTSIDE_WORKING_HOURS' using errcode = 'P0001';
  end if;

  -- Requests for the same phone wait for each other, so two at once can't both
  -- slip under the limit. The lock ends with the transaction.
  perform pg_advisory_xact_lock(hashtextextended(v_business.id::text || v_phone, 0));

  -- Sent again because the first answer got lost (slow internet)? Return that booking.
  -- The name must match too, so knowing a phone number is not enough to find it.
  select id into v_id from public.bookings
  where business_id = v_business.id
    and service_id = v_service.id
    and start_at = p_start_at
    and status = 'confirmed'
    and public.phone_key(customer_phone) = v_phone
    and customer_name = trim(p_customer_name);
  if found then
    return v_id;
  end if;

  if (
    select count(*) from public.bookings
    where business_id = v_business.id
      and status = 'confirmed'
      and start_at > now()
      and public.phone_key(customer_phone) = v_phone
  ) >= 3 then
    raise exception 'TOO_MANY_BOOKINGS' using errcode = 'P0001';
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

$migration$; end if; end $step$;

do $step$ begin if not coalesce(exists (
        select from pg_proc
        where oid = to_regprocedure('public.create_booking(uuid, timestamptz, text, text)')
          and prosrc like '%is_business_owner%'
      ), false) then execute $migration$

-- Step 8: the limit of 3 bookings per phone number does not apply to the owner.
-- Run this in Supabase after 20261231010000_booking_limit.sql:
-- Dashboard -> SQL Editor -> New query -> paste -> Run.

-- create_booking: same as before, plus the exception for owners.
create or replace function public.create_booking(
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
  v_phone      text := public.phone_key(p_customer_phone);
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

  -- A booking may end when the break starts, or start when it ends.
  if v_hours.break_start is not null
     and v_local_start::time < v_hours.break_end
     and v_local_end::time > v_hours.break_start then
    raise exception 'OUTSIDE_WORKING_HOURS' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.closed_dates
    where business_id = v_business.id and closed_on = v_local_start::date
  ) then
    raise exception 'OUTSIDE_WORKING_HOURS' using errcode = 'P0001';
  end if;

  -- Requests for the same phone wait for each other, so two at once can't both
  -- slip under the limit. The lock ends with the transaction.
  perform pg_advisory_xact_lock(hashtextextended(v_business.id::text || v_phone, 0));

  -- Sent again because the first answer got lost (slow internet)? Return that booking.
  -- The name must match too, so knowing a phone number is not enough to find it.
  select id into v_id from public.bookings
  where business_id = v_business.id
    and service_id = v_service.id
    and start_at = p_start_at
    and status = 'confirmed'
    and public.phone_key(customer_phone) = v_phone
    and customer_name = trim(p_customer_name);
  if found then
    return v_id;
  end if;

  -- Owners add bookings for people who call, so the limit is only for customers.
  if not public.is_business_owner(v_business.id) and (
    select count(*) from public.bookings
    where business_id = v_business.id
      and status = 'confirmed'
      and start_at > now()
      and public.phone_key(customer_phone) = v_phone
  ) >= 3 then
    raise exception 'TOO_MANY_BOOKINGS' using errcode = 'P0001';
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

$migration$; end if; end $step$;

do $step$ begin if not coalesce(to_regclass('public.telegram_links') is not null, false) then execute $migration$

-- Telegram alerts: tell the owner about new bookings.
-- Run this in Supabase after 20261231020000_owner_bookings.sql:
-- Dashboard -> SQL Editor -> New query -> paste -> Run.


create table public.telegram_links (
  business_id       uuid primary key references public.businesses (id) on delete cascade,
  -- Part of the link the owner opens in Telegram. Works once, for a short time.
  token             uuid,
  token_expires_at  timestamptz,
  -- The owner's Telegram chat, encrypted by the app (src/lib/telegram.ts), because
  -- claim_booking_alert() below can be called by anyone.
  chat              text check (length(chat) <= 200),
  connected_at      timestamptz
);

alter table public.telegram_links enable row level security;
revoke all on public.telegram_links from anon;

create policy "Owners manage their Telegram link"
  on public.telegram_links for all to authenticated
  using (public.is_business_owner(business_id))
  with check (public.is_business_owner(business_id));

-- When the owner was told about this booking, so nobody is told twice.
alter table public.bookings add column alerted_at timestamptz;

-- Called when the owner taps Start in Telegram. Nobody is logged in there: knowing the
-- token is the proof. Returns the name of the business, or null if the token is wrong,
-- used or expired.
create function public.link_telegram(p_business_id uuid, p_token uuid, p_chat text) returns text
language sql volatile security definer set search_path = public as $$
  update public.telegram_links l
  set chat = p_chat, connected_at = now(), token = null, token_expires_at = null
  from public.businesses b
  where b.id = l.business_id
    and l.business_id = p_business_id
    and l.token = p_token
    and l.token_expires_at > now()
  returning b.name;
$$;

-- Where to send the alert for a new booking. Only answers once per booking, only for
-- fresh ones, and never says who booked: the app knows that from the form.
create function public.claim_booking_alert(p_booking_id uuid)
returns table (business_id uuid, chat text, timezone text, service_name text)
language sql volatile security definer set search_path = public as $$
  update public.bookings bk
  set alerted_at = now()
  from public.telegram_links l, public.businesses b, public.services s
  where bk.id = p_booking_id
    and bk.alerted_at is null
    and bk.status = 'confirmed'
    and bk.created_at > now() - interval '10 minutes'
    and l.business_id = bk.business_id
    and l.chat is not null
    and b.id = bk.business_id
    and s.id = bk.service_id
  returning b.id, l.chat, b.timezone, s.name;
$$;

revoke execute on function public.link_telegram(uuid, uuid, text) from public;
revoke execute on function public.claim_booking_alert(uuid) from public;
grant execute on function public.link_telegram(uuid, uuid, text) to anon, authenticated;
grant execute on function public.claim_booking_alert(uuid) to anon, authenticated;

$migration$; end if; end $step$;

do $step$ begin if not coalesce(has_table_privilege('anon', to_regclass('public.closed_dates'), 'select')
      and has_table_privilege('authenticated', to_regclass('public.telegram_links'), 'insert')
      and not has_table_privilege('anon', to_regclass('public.businesses'), 'insert'), false) then execute $migration$

-- Who may use which table. Since 30 October 2026 Supabase no longer lets the app use new
-- tables by itself, so without this every page fails with "permission denied for table".
-- On older projects it takes away what the app doesn't need.
-- Which rows someone sees or changes is still decided by the security rules (RLS).


revoke all on
  public.businesses, public.services, public.working_hours, public.closed_dates,
  public.bookings, public.telegram_links
from anon, authenticated;

-- What the public booking page shows.
grant select on
  public.businesses, public.services, public.working_hours, public.closed_dates
to anon, authenticated;

-- What owners manage.
grant insert, update, delete on
  public.businesses, public.services, public.working_hours, public.closed_dates
to authenticated;
grant select, insert, update, delete on public.telegram_links to authenticated;

-- Bookings are made with create_booking(). Owners may only change the status.
grant select, update (status) on public.bookings to authenticated;

$migration$; end if; end $step$;

commit;

select step, case when ok then 'OK' else 'MISSING' end as status
from (values
  (1, 'migrations/20261224000000_initial_schema.sql',
      to_regclass('public.bookings') is not null),
  (2, 'migrations/20261231000000_breaks_and_closed_dates.sql',
      to_regclass('public.closed_dates') is not null),
  (3, 'migrations/20261231010000_booking_limit.sql',
      to_regprocedure('public.phone_key(text)') is not null),
  (4, 'migrations/20261231020000_owner_bookings.sql',
      exists (
        select from pg_proc
        where oid = to_regprocedure('public.create_booking(uuid, timestamptz, text, text)')
          and prosrc like '%is_business_owner%'
      )),
  (5, 'migrations/20261231030000_telegram_alerts.sql',
      to_regclass('public.telegram_links') is not null),
  (6, 'migrations/20261231040000_table_permissions.sql',
      has_table_privilege('anon', to_regclass('public.closed_dates'), 'select')
      and has_table_privilege('authenticated', to_regclass('public.telegram_links'), 'insert')
      and not has_table_privilege('anon', to_regclass('public.businesses'), 'insert')),
  (7, 'Security rules are on for every table',
      to_regclass('public.bookings') is not null and not exists (
        select from pg_class
        where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity
      ))
) as checks (position, step, ok)
order by position;

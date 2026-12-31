-- Step 5: one optional break per day, and specific closed dates (holidays).
-- Run this in Supabase after the initial schema:
-- Dashboard -> SQL Editor -> New query -> paste -> Run.

begin;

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

commit;

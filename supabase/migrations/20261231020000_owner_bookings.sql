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

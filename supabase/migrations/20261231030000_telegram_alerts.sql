-- Telegram alerts: tell the owner about new bookings.
-- Run this in Supabase after 20261231020000_owner_bookings.sql:
-- Dashboard -> SQL Editor -> New query -> paste -> Run.

begin;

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

commit;

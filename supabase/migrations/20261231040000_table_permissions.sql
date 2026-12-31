-- Who may use which table. Since 30 October 2026 Supabase no longer lets the app use new
-- tables by itself, so without this every page fails with "permission denied for table".
-- On older projects it takes away what the app doesn't need.
-- Which rows someone sees or changes is still decided by the security rules (RLS).

begin;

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

commit;

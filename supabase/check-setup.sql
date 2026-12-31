-- Shows which migrations have been run. It only reads; it changes nothing.
-- Supabase dashboard -> SQL Editor -> New query -> paste -> Run.
-- Every row should say OK. If one says MISSING, run setup.sql: it adds what is missing.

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

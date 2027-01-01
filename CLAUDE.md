# Booking system for small businesses

Online booking tool for barbers, salons, tutors and clinics.
Owners manage services and hours; customers book a time slot
without an account.

Full spec: "Booking system: project spec for Claude Code" (Claude doc).

## Stack
- Next.js (App Router) + TypeScript (strict)
- Tailwind CSS
- Supabase (Postgres, Auth, row level security)
- Zod for validation, date-fns + date-fns-tz for time
- Vitest (unit), Playwright (end to end)

## Rules
- Mobile first: design for a 360px-wide screen first.
- Keep pages light; avoid heavy libraries and large images.
- All times are stored in UTC and shown in the business timezone
  (default Africa/Addis_Ababa).
- Prices are whole numbers in ETB.
- Slot calculation lives in src/lib/slots.ts as a pure function with tests.
- Validate every form and API input with Zod on the server.
- Never trust the client for security; rely on Supabase RLS.
- Keep all UI text in src/lib/strings.ts so we can add Amharic later.
- Make small changes, run tests and lint after each change.
- Commit as the repo owner only, never as Claude. In a new clone, first run:
  git config user.name "Abel AD"
  git config user.email "204834848+ads-tres@users.noreply.github.com"
  Do not add Co-Authored-By or Claude-Session lines to commit messages.
- This Next.js version may differ from what you know: check
  node_modules/next/dist/docs/ before using an API (see AGENTS.md).

## Project layout
- src/app/            routes (App Router)
- src/lib/strings.ts  all UI text
- src/app/globals.css  colours and type of the design (bg-navy, text-slate, title-page ...)
- src/components/ui.tsx  shared parts: buttonStyles, Field, BottomBar, ScreenHeader, Switch
- src/components/day-bar.tsx  the opening hours as a bar; src/lib/day.ts works out what is on it
- src/images/         the drawings (Tero the hoopoe, shops); show them with <Picture>
- src/lib/supabase/   Supabase clients (browser, server, proxy session refresh)
- src/lib/owner.ts    getOwner / requireBusiness for owner pages
- src/lib/time.ts     business-timezone helpers (todayIn, dayRange, formatTime)
- src/lib/shop-kind.ts  picks the shop drawing from the business name and services
- src/app/b/[slug]/   public booking page, confirmation page and its calendar file
- src/app/example/    the same booking steps with a made-up shop; saves nothing
- src/components/booking/  booking steps shared by customers and the owner
- src/lib/create-booking.ts  shared booking action (the client decides who is booking)
- src/lib/public-booking.ts  data for the public pages (never reads the session)
- src/proxy.ts        session refresh + guards /dashboard and /onboarding
- Cache Components is on: anything reading cookies/session goes inside <Suspense>
- supabase/migrations SQL migrations. A new table needs "grant" lines and a security rule:
                      Supabase gives the app no access by itself
- supabase/check-setup.sql  shows which migrations have run; add a row for each new one
- supabase/setup.sql  all migrations in one file, for the Supabase SQL Editor. Generated:
                      run npm run setup-sql after adding a migration
- src/lib/env.ts      checks the Supabase settings; next.config.ts runs it in every build
- DEPLOY.md           how the site is put online (Vercel + Supabase)
- src/app/(auth)/     login, signup, forgot-password and reset-password; actions.ts for all
- src/lib/telegram.ts  the Telegram bot; src/lib/booking-alert.ts sends new bookings;
                      src/app/api/telegram/ is called by Telegram to connect an owner
- supabase/tests      schema and security tests (PGlite); local-db.mjs is shared with e2e
- e2e/                Playwright tests; supabase-stub.mjs runs the real migrations
- src/lib/or-else.ts  wrap server actions called from forms, so losing the internet
                      shows a message and keeps what was typed
- error.tsx / loading.tsx  loaders throw on database errors; never show "empty" instead
- A Suspense fallback must never be a usable form: what people type in it is lost

## Commands
- npm run dev    start dev server
- npm run test   run Vitest
- npm run test:e2e  run Playwright (builds the app; uses a local stand-in, never Supabase)
- npm run lint   run ESLint
- npm run build  production build

## Progress
- [x] 1. Setup
- [x] 2. Database
- [x] 3. Auth
- [x] 4. Services
- [x] 5. Working hours (with breaks and closed dates)
- [x] 6. Slot logic
- [x] 7. Booking page
- [x] 8. Dashboard (with add booking and settings)
- [x] 9. Polish
- [ ] 10. Deploy

## Agreed additions to the spec
- getAvailableSlots (src/lib/slots.ts) and create_booking() (SQL) apply the same
  rules, breaks and closed dates included. Change them together; the schema
  tests check that they agree.
- Times are shown on the 24-hour clock with the Ethiopian time beside it: 9:00 (3:00 local).
- create_booking() allows 3 upcoming bookings per phone number and business, and
  returns the existing booking when the same one is sent twice.
- The limit does not apply to the owner's own "Add booking" page.
- Owners can reset a forgotten password by email (needs step 9 in DEPLOY.md). The link is
  only used up when the new password is sent, because some email apps open links first.
- Owners can get customers' new bookings on Telegram (My shop). Sent after the response,
  so it never slows down or breaks a booking. TELEGRAM_BOT_TOKEN is the only setting;
  without it the feature is hidden. The chat id is stored encrypted.
- The look follows the "Booking app design" (Claude design by the owner). One navy button per
  screen. Tero welcomes, celebrates or fills an empty screen; he is never in the daily list,
  in errors or when cancelling.
- The booking steps are service, time, details. Each has its own address, so the phone's back
  button works. The details step (?at=...) opens without loading anything.
- React resets a form after its action. A controlled <select> then needs its option as the
  default (see src/app/dashboard/hours/time-select.tsx), or it falls back to the first one.

## Out of scope (do not build yet)
SMS reminders, payments, multiple staff, customer accounts.

# Qetero: online booking for small businesses

Customers book a time slot from a simple link; owners manage services,
working hours and bookings from a dashboard.

## Run it locally

1. Install Node.js 20 or newer.
2. `npm install`
3. Copy `.env.example` to `.env.local` and add your Supabase project URL
   and anon key (Supabase dashboard -> Project Settings -> API).
4. `npm run dev` and open http://localhost:3000

## Scripts

- `npm run dev`       development server
- `npm run test`      unit tests (Vitest)
- `npm run test:e2e`  browser tests (Playwright)
- `npm run lint`      ESLint
- `npm run build`     production build

The browser tests take about a minute. They build the app and run it against a
small stand-in on your computer, so they never touch your Supabase project.
Before the first run, install the test browser: `npx playwright install chromium`

See `CLAUDE.md` for project rules and build progress.

import { defineConfig } from "@playwright/test";

const APP_PORT = 3100;
export const STUB_PORT = 54329;
// Not a real bot: messages go to the stand-in.
export const TELEGRAM_BOT_TOKEN = "123456:test-token";

// Tests the production build in a real browser, against a local stand-in for Supabase
// (see e2e/supabase-stub.mjs). It never touches your Supabase project.
export default defineConfig({
  testDir: "e2e",
  // One at a time: some tests switch the stand-in to "down" or "slow" for everyone.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: {
    baseURL: `http://localhost:${APP_PORT}`,
    // The smallest phone we design for.
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
    actionTimeout: 10_000,
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "node e2e/supabase-stub.mjs",
      url: `http://localhost:${STUB_PORT}/test/ready`,
      env: { PORT: String(STUB_PORT) },
    },
    {
      command: `npm run build && npm run start -- -p ${APP_PORT}`,
      url: `http://localhost:${APP_PORT}`,
      timeout: 180_000,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: `http://localhost:${STUB_PORT}`,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon-key",
        TELEGRAM_BOT_TOKEN,
        TELEGRAM_API_URL: `http://localhost:${STUB_PORT}/telegram`,
        VERCEL_PROJECT_PRODUCTION_URL: "qetero.test",
      },
    },
  ],
});

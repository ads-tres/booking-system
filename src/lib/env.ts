import { z } from "zod";

const HELP =
  "On your computer: copy .env.example to .env.local and fill it in. " +
  "On Vercel: Settings > Environment Variables, then deploy again. See DEPLOY.md.";

// Supabase's secret keys skip every security rule. Settings that start with NEXT_PUBLIC_
// are sent to all visitors, so a secret key here would open the whole database.
function isSecretKey(key: string): boolean {
  if (key.startsWith("sb_secret_")) return true;
  try {
    const payload = key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload)).role === "service_role";
  } catch {
    return false; // not an old-style key
  }
}

const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z
    .string("is missing")
    .trim()
    .pipe(z.url({ protocol: /^https?$/, error: "is missing or not a web address" }))
    // Supabase also shows this address with /rest/v1 at the end, which would not work.
    .transform((url) => new URL(url).origin),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z
    .string("is missing")
    .trim()
    .min(1, "is missing")
    .refine((key) => !isSecretKey(key), "is a secret key. Use the publishable key, and replace the secret one in Supabase"),
});

// Checks the settings and explains what is wrong, by name.
export function parseEnv(vars: Record<string, string | undefined>) {
  const parsed = schema.safeParse(vars);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}.`);
    throw new Error(`Supabase settings: ${problems.join(" ")} ${HELP}`);
  }
  return {
    supabaseUrl: parsed.data.NEXT_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: parsed.data.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
}

// Written out in full because Next.js replaces these exact names in the browser code.
const load = () =>
  parseEnv({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });

let cached: ReturnType<typeof load> | undefined;

export const env = {
  get supabaseUrl() {
    return (cached ??= load()).supabaseUrl;
  },
  get supabaseAnonKey() {
    return (cached ??= load()).supabaseAnonKey;
  },
};

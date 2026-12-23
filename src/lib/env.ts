import { z } from "zod";

// Validates environment variables once, with a clear error if one is missing.
const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

function load() {
  const parsed = schema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
  if (!parsed.success) {
    throw new Error(
      "Missing Supabase settings. Copy .env.example to .env.local and fill in your project URL and anon key.",
    );
  }
  return {
    supabaseUrl: parsed.data.NEXT_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: parsed.data.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
}

let cached: ReturnType<typeof load> | undefined;

export const env = {
  get supabaseUrl() {
    return (cached ??= load()).supabaseUrl;
  },
  get supabaseAnonKey() {
    return (cached ??= load()).supabaseAnonKey;
  },
};

import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

// Supabase client for the public booking pages. It never reads the session, so an
// owner opening their own link sees exactly what customers see.
export function createPublicClient() {
  return createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

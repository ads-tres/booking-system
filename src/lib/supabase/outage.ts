import { isAuthRetryableFetchError, type AuthError } from "@supabase/supabase-js";

// True when Supabase could not answer, as opposed to "nobody is logged in".
// Without this difference, a short outage would look like being logged out.
export function isOutage(error: AuthError | null): boolean {
  return error !== null && (isAuthRetryableFetchError(error) || (error.status ?? 0) >= 500);
}

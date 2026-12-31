import { AuthApiError, AuthRetryableFetchError, AuthSessionMissingError } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { isOutage } from "@/lib/supabase/outage";

describe("isOutage", () => {
  it("is true when Supabase can't be reached or fails", () => {
    expect(isOutage(new AuthRetryableFetchError("fetch failed", 0))).toBe(true);
    expect(isOutage(new AuthApiError("Internal error", 500, "unexpected_failure"))).toBe(true);
  });

  it("is false when the visitor is simply not logged in", () => {
    expect(isOutage(null)).toBe(false);
    expect(isOutage(new AuthSessionMissingError())).toBe(false);
    expect(isOutage(new AuthApiError("Invalid token", 403, "bad_jwt"))).toBe(false);
  });
});

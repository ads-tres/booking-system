import { describe, expect, it } from "vitest";
import { parseEnv } from "@/lib/env";

const URL = "https://abc.supabase.co";
const vars = (url?: string, key?: string) => ({
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: key,
});
const oldKey = (role: string) => `header.${btoa(JSON.stringify({ iss: "supabase", role }))}.signature`;

describe("parseEnv", () => {
  it("accepts the publishable key and the older anon key", () => {
    expect(parseEnv(vars(URL, "sb_publishable_abc"))).toEqual({
      supabaseUrl: URL,
      supabaseAnonKey: "sb_publishable_abc",
    });
    expect(parseEnv(vars(URL, oldKey("anon"))).supabaseAnonKey).toBe(oldKey("anon"));
  });

  it("repairs small copy and paste mistakes", () => {
    expect(parseEnv(vars(` ${URL}/rest/v1/ `, " sb_publishable_abc\n"))).toEqual({
      supabaseUrl: URL,
      supabaseAnonKey: "sb_publishable_abc",
    });
  });

  it("names every setting that is missing or wrong", () => {
    expect(() => parseEnv(vars())).toThrow(/SUPABASE_URL is missing.*SUPABASE_ANON_KEY is missing/);
    expect(() => parseEnv(vars("", ""))).toThrow(/SUPABASE_URL is missing.*SUPABASE_ANON_KEY is missing/);
    expect(() => parseEnv(vars("abc.supabase.co", "sb_publishable_abc"))).toThrow(/not a web address/);
  });

  it("refuses secret keys, and never repeats them in the message", () => {
    for (const key of ["sb_secret_abc123", oldKey("service_role")]) {
      expect(() => parseEnv(vars(URL, key))).toThrow(/is a secret key/);
      expect(() => parseEnv(vars(URL, key))).not.toThrow(key);
    }
  });
});

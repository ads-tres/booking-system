import { describe, expect, it } from "vitest";
import { slugify, SLUG_PATTERN } from "@/lib/slug";

describe("slugify", () => {
  it.each([
    ["Abebe Barber", "abebe-barber"],
    ["Abebe's Barber Shop", "abebes-barber-shop"],
    ["  Selam  Beauty  Salon!! ", "selam-beauty-salon"],
    ["Café Bole #2", "cafe-bole-2"],
    ["ቀጠሮ", ""],
  ])("%s -> %s", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it("limits length to 40 without a trailing dash", () => {
    const s = slugify("a".repeat(39) + " bbbb");
    expect(s.length).toBeLessThanOrEqual(40);
    expect(s.endsWith("-")).toBe(false);
  });

  it("always produces a valid slug when not empty", () => {
    for (const name of ["Hello World", "x--y", "-lead-", "A1 B2 C3"]) {
      expect(slugify(name)).toMatch(SLUG_PATTERN);
    }
  });
});

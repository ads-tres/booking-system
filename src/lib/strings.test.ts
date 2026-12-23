import { describe, expect, it } from "vitest";
import { strings } from "@/lib/strings";

describe("strings", () => {
  it("has three how-it-works steps", () => {
    expect(strings.landing.steps).toHaveLength(3);
  });
});

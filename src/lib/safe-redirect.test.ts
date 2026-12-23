import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/safe-redirect";

describe("safeNextPath", () => {
  it("keeps local paths", () => {
    expect(safeNextPath("/dashboard/services?x=1")).toBe("/dashboard/services?x=1");
  });

  it.each(["https://evil.com", "//evil.com", "/\\evil.com", "dashboard", undefined, null, 5])(
    "falls back for %s",
    (value) => {
      expect(safeNextPath(value)).toBe("/dashboard");
    },
  );
});

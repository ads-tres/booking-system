import { describe, expect, it } from "vitest";
import { businessSchema, signupSchema } from "@/lib/validation";

describe("signupSchema", () => {
  it("accepts a valid email and password", () => {
    const r = signupSchema.safeParse({ email: " Owner@Example.com ", password: "secret123" });
    expect(r.success && r.data.email).toBe("owner@example.com");
  });

  it("rejects short passwords", () => {
    expect(signupSchema.safeParse({ email: "a@b.co", password: "short" }).success).toBe(false);
  });
});

describe("businessSchema", () => {
  const ok = { name: "Abebe Barber", slug: "abebe-barber", phone: "", address: "" };

  it("accepts a business and turns empty optional fields into null", () => {
    const r = businessSchema.safeParse(ok);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.phone).toBeNull();
      expect(r.data.address).toBeNull();
    }
  });

  it("accepts Ethiopian phone formats", () => {
    for (const phone of ["0911234567", "+251911234567", "+251 91 123 4567"]) {
      expect(businessSchema.safeParse({ ...ok, phone }).success).toBe(true);
    }
  });

  it("rejects bad slugs", () => {
    for (const slug of ["ab", "Has Space", "-dash", "dash-", "a--b", "under_score"]) {
      expect(businessSchema.safeParse({ ...ok, slug }).success, slug).toBe(false);
    }
  });

  it("lowercases the slug", () => {
    const r = businessSchema.safeParse({ ...ok, slug: "Abebe-Barber" });
    expect(r.success && r.data.slug).toBe("abebe-barber");
  });
});

import { describe, expect, it } from "vitest";
import { businessSchema, serviceSchema, signupSchema } from "@/lib/validation";

describe("serviceSchema", () => {
  const ok = { name: "Haircut", price: "200", duration_minutes: "30" };

  it("turns form strings into numbers", () => {
    const r = serviceSchema.safeParse(ok);
    expect(r.success && r.data).toEqual({ name: "Haircut", price: 200, duration_minutes: 30 });
  });

  it("allows free services", () => {
    expect(serviceSchema.safeParse({ ...ok, price: "0" }).success).toBe(true);
  });

  it.each([
    ["price", "-5"],
    ["price", "12.5"],
    ["price", ""],
    ["price", "abc"],
    ["duration_minutes", "0"],
    ["duration_minutes", "7"],
    ["duration_minutes", "485"],
    ["name", "   "],
  ])("rejects %s = %j", (field, value) => {
    expect(serviceSchema.safeParse({ ...ok, [field]: value }).success).toBe(false);
  });
});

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

import { describe, expect, it } from "vitest";
import { strings } from "@/lib/strings";
import {
  bookingSchema,
  businessSchema,
  dateSchema,
  fieldErrors,
  serviceSchema,
  signupSchema,
  weekHoursSchema,
} from "@/lib/validation";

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

describe("weekHoursSchema", () => {
  const v = strings.validation;
  const open = {
    is_closed: false,
    has_break: false,
    open_time: "09:00",
    close_time: "18:00",
    break_start: "",
    break_end: "",
  };
  // A normal week with Monday (index 1) changed.
  const week = (monday: Partial<typeof open>) =>
    Array.from({ length: 7 }, (_, i) => (i === 1 ? { ...open, ...monday } : open));
  const mondayResult = (monday: Partial<typeof open>) => {
    const r = weekHoursSchema.safeParse(week(monday));
    return r.success ? r.data[1] : fieldErrors(r.error);
  };

  it("keeps opening hours and a break", () => {
    expect(mondayResult({ has_break: true, break_start: "12:00", break_end: "13:00" })).toEqual({
      is_closed: false,
      open_time: "09:00",
      close_time: "18:00",
      break_start: "12:00",
      break_end: "13:00",
    });
  });

  it("clears the times of a closed day, even invalid ones", () => {
    expect(mondayResult({ is_closed: true, open_time: "20:00", has_break: true })).toEqual({
      is_closed: true,
      open_time: null,
      close_time: null,
      break_start: null,
      break_end: null,
    });
  });

  it("ignores break times when the break was removed", () => {
    expect(mondayResult({ break_start: "12:00", break_end: "11:00" })).toMatchObject({
      break_start: null,
      break_end: null,
    });
  });

  it.each([
    ["a missing time", { open_time: "" }, v.hoursRequired],
    ["an impossible time", { close_time: "25:00" }, v.hoursRequired],
    ["closing before opening", { close_time: "08:00" }, v.hoursOrder],
    ["closing at opening time", { close_time: "09:00" }, v.hoursOrder],
    ["half a break", { has_break: true, break_start: "12:00" }, v.breakRequired],
    ["a backwards break", { has_break: true, break_start: "13:00", break_end: "12:00" }, v.breakOrder],
    ["a break before opening", { has_break: true, break_start: "08:00", break_end: "10:00" }, v.breakInside],
    ["a break until closing", { has_break: true, break_start: "17:00", break_end: "18:00" }, v.breakInside],
  ])("rejects %s and names the day", (_name, monday, message) => {
    expect(mondayResult(monday)).toEqual({ "1": message });
  });

  it("needs all seven days", () => {
    expect(weekHoursSchema.safeParse(week({}).slice(1)).success).toBe(false);
  });
});

describe("dateSchema", () => {
  it("accepts real calendar dates only", () => {
    expect(dateSchema.safeParse("2027-01-07").success).toBe(true);
    for (const bad of ["", null, "2027-02-30", "07/01/2027"]) {
      expect(dateSchema.safeParse(bad).success, String(bad)).toBe(false);
    }
  });
});

describe("bookingSchema", () => {
  const ok = {
    service_id: "3f0c1f5e-8a55-4d3c-9d5e-0a1b2c3d4e5f",
    start_at: "2027-01-07T06:00:00.000Z",
    slug: "abebe-barber",
    customer_name: " Sara Tesfaye ",
    customer_phone: "0911 234 567",
  };

  it("accepts a booking and trims the name", () => {
    const r = bookingSchema.safeParse(ok);
    expect(r.success && r.data.customer_name).toBe("Sara Tesfaye");
  });

  it.each([
    ["service_id", "1"],
    ["start_at", "tomorrow"],
    ["start_at", ""],
    ["slug", "../dashboard"],
    ["customer_name", " A "],
    ["customer_phone", ""],
    ["customer_phone", "call me"],
  ])("rejects %s = %j", (field, value) => {
    expect(bookingSchema.safeParse({ ...ok, [field]: value }).success).toBe(false);
  });
});

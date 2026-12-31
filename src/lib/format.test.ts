import { describe, expect, it } from "vitest";
import { formatDate, formatDuration, formatPrice } from "@/lib/format";

describe("formatPrice", () => {
  it.each([
    [0, "0 ETB"],
    [200, "200 ETB"],
    [1500, "1,500 ETB"],
  ])("%i -> %s", (input, expected) => expect(formatPrice(input)).toBe(expected));
});

describe("formatDuration", () => {
  it.each([
    [5, "5 min"],
    [30, "30 min"],
    [60, "1 h"],
    [90, "1 h 30 min"],
    [480, "8 h"],
  ])("%i -> %s", (input, expected) => expect(formatDuration(input)).toBe(expected));
});

describe("formatDate", () => {
  it("shows the same calendar date with its weekday", () => {
    expect(formatDate("2027-01-07")).toBe("Thu, 7 Jan 2027");
  });
});

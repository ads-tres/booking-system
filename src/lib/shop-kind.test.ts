import { describe, expect, it } from "vitest";
import { shopKind } from "@/lib/shop-kind";

describe("shopKind", () => {
  it.each([
    ["Abebe Barber", [], "barber"],
    ["Selam Beauty Salon", ["Haircut"], "salon"],
    ["Hiwot Dental Clinic", ["Facial"], "clinic"],
    ["Mekdes", ["Maths lesson"], "tutor"],
    ["Abebe & Sons", ["Haircut", "Beard trim"], "barber"],
    ["ሰላም የውበት ሳሎን", [], "salon"],
    ["Bole Consulting", ["Meeting"], "other"],
    ["Spare Parts Plus", [], "other"], // not a spa
  ])("%s with %j is a %s", (name, services, kind) => {
    expect(shopKind(name, services)).toBe(kind);
  });
});

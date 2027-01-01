export type ShopKind = "barber" | "salon" | "tutor" | "clinic" | "other";

// Only picks the drawing on the booking page, from the words the owner already typed.
// The first match wins: a salon can also offer haircuts, and a clinic facials.
const WORDS: [ShopKind, RegExp][] = [
  ["clinic", /clinic|dental|dentist|doctor|medical|physio|ክሊኒክ|ሕክምና|ህክምና/i],
  ["tutor", /tutor|lesson|teacher|school|academy|\bmaths?\b|ትምህርት|አስጠኚ/i],
  ["salon", /salon|beauty|\bspa\b|nails?\b|braid|manicure|pedicure|make-?up|facial|massage|lashes|ሳሎን|ውበት|የሴቶች/i],
  ["barber", /barber|hair ?cut|shav(e|ing)|beard|ባርበር|የወንዶች/i],
];

const match = (text: string) => WORDS.find(([, words]) => words.test(text))?.[0];

// The name says it best ("Abebe Barber"); the services help when it doesn't ("Abebe & Sons").
export function shopKind(name: string, services: string[]): ShopKind {
  return match(name) ?? match(services.join(", ")) ?? "other";
}

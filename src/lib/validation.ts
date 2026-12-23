import { z } from "zod";
import { SLUG_PATTERN } from "@/lib/slug";
import { strings } from "@/lib/strings";

const v = strings.validation;

// Accepts Ethiopian numbers like 0911234567 or +251911234567 (spaces allowed).
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ]{7,20}$/, v.phone);

// Trim first: phones often add a space after the email when autofilling.
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email(v.email));

export const signupSchema = z.object({
  email: emailSchema,
  password: z.string().min(8, v.passwordLength).max(72, v.passwordLength),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, v.passwordRequired),
});

export const businessSchema = z.object({
  name: z.string().trim().min(2, v.businessName).max(80, v.businessName),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, v.slugLength)
    .max(40, v.slugLength)
    .regex(SLUG_PATTERN, v.slugFormat),
  phone: z.union([z.literal(""), phoneSchema]).transform((p) => p || null),
  address: z
    .string()
    .trim()
    .max(200, v.address)
    .transform((a) => a || null),
});

// Form fields arrive as strings; empty means "not filled in".
const wholeNumber = (message: string) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, message)
    .transform(Number);

export const serviceSchema = z.object({
  name: z.string().trim().min(1, v.serviceName).max(80, v.serviceName),
  price: wholeNumber(v.price).pipe(z.number().int().min(0, v.price).max(1_000_000, v.price)),
  duration_minutes: wholeNumber(v.duration).pipe(
    z.number().int().min(5, v.duration).max(480, v.duration).multipleOf(5, v.duration),
  ),
});

export const idSchema = z.uuid();

// Field errors keyed by field name, first message only.
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

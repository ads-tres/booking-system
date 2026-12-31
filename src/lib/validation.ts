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

const newPasswordSchema = z.string().min(8, v.passwordLength).max(72, v.passwordLength);

export const signupSchema = z.object({
  email: emailSchema,
  password: newPasswordSchema,
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z.object({ password: newPasswordSchema });

// What the reset email adds to the link: "token_hash" with the template from DEPLOY.md,
// which works on any phone, or "code" with Supabase's own template, which only works in
// the browser that asked for it.
const linkPart = z.string().regex(/^[\w-]{10,200}$/);
export const resetLinkSchema = z.union([
  z.object({ token_hash: linkPart }),
  z.object({ code: linkPart }),
]);
export type ResetLink = z.infer<typeof resetLinkSchema>;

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

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const timeOrNull = z.string().transform((t) => (TIME_PATTERN.test(t) ? t : null));

// One weekday. A closed day clears its times; otherwise the times must make sense.
// "HH:MM" strings compare correctly as text.
const dayHoursSchema = z
  .object({
    is_closed: z.boolean(),
    has_break: z.boolean(),
    open_time: timeOrNull,
    close_time: timeOrNull,
    break_start: timeOrNull,
    break_end: timeOrNull,
  })
  .transform((d, ctx) => {
    const closed = { is_closed: true, open_time: null, close_time: null, break_start: null, break_end: null };
    if (d.is_closed) return closed;

    const fail = (message: string) => {
      ctx.addIssue({ code: "custom", message });
      return z.NEVER;
    };
    const { open_time, close_time, break_start, break_end } = d;
    if (!open_time || !close_time) return fail(v.hoursRequired);
    if (close_time <= open_time) return fail(v.hoursOrder);
    const open = { is_closed: false, open_time, close_time };
    if (!d.has_break) return { ...open, break_start: null, break_end: null };

    if (!break_start || !break_end) return fail(v.breakRequired);
    if (break_end <= break_start) return fail(v.breakOrder);
    if (break_start <= open_time || break_end >= close_time) return fail(v.breakInside);
    return { ...open, break_start, break_end };
  });

// Seven days, index 0 = Sunday. fieldErrors() gives one message per day index.
export const weekHoursSchema = z.array(dayHoursSchema).length(7);

export const dateSchema = z.iso.date(v.date);

// What a customer sends to make a booking.
export const bookingSchema = z.object({
  service_id: z.uuid(),
  start_at: z.iso.datetime(),
  customer_name: z.string().trim().min(2, v.customerName).max(80, v.customerName),
  customer_phone: phoneSchema,
});

export const bookingStatusSchema = z.enum(["confirmed", "cancelled", "completed", "no_show"]);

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

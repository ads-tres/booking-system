"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isOutage } from "@/lib/supabase/outage";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/safe-redirect";
import { strings } from "@/lib/strings";
import {
  fieldErrors,
  forgotPasswordSchema,
  loginSchema,
  resetLinkSchema,
  resetPasswordSchema,
  signupSchema,
  type ResetLink,
} from "@/lib/validation";

export type AuthState = {
  errors?: Record<string, string>;
  email?: string;
  checkEmail?: boolean;
};

const e = strings.auth.errors;

function authErrorMessage(code: string | undefined): string {
  switch (code) {
    case "invalid_credentials":
      return e.invalidCredentials;
    case "email_not_confirmed":
      return e.emailNotConfirmed;
    case "user_already_exists":
    case "email_exists":
      return e.userExists;
    case "weak_password":
      return e.weakPassword;
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return e.rateLimit;
    default:
      return e.generic;
  }
}

async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const raw = { email: formData.get("email"), password: formData.get("password") };
  const email = typeof raw.email === "string" ? raw.email : "";
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { errors: { form: authErrorMessage(error.code) }, email };

  // On a slow connection "Log in" can be tapped before the hidden field has arrived. The
  // page's own address says the same.
  const page = URL.parse((await headers()).get("referer") ?? "");
  redirect(safeNextPath(formData.get("next") ?? page?.searchParams.get("next")));
}

export async function signup(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const raw = { email: formData.get("email"), password: formData.get("password") };
  const email = typeof raw.email === "string" ? raw.email : "";
  const parsed = signupSchema.safeParse(raw);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), email };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    ...parsed.data,
    options: { emailRedirectTo: `${await siteOrigin()}/auth/callback?next=/onboarding` },
  });
  if (error) return { errors: { form: authErrorMessage(error.code) }, email };

  // With email confirmation on (Supabase default) there is no session yet.
  if (!data.session) return { checkEmail: true, email: parsed.data.email };

  redirect("/onboarding");
}

// Sends the email with a link to /reset-password.
export async function requestPasswordReset(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const raw = formData.get("email");
  const email = typeof raw === "string" ? raw : "";
  const parsed = forgotPasswordSchema.safeParse({ email });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), email };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${await siteOrigin()}/reset-password`,
  });
  if (error) {
    // "email_address_not_authorized" means no email service is connected: see DEPLOY.md.
    console.error(`Password reset email: ${error.code ?? error.name}`);
    const message = authErrorMessage(error.code);
    return { errors: { form: message === e.rateLimit ? message : e.emailFailed }, email };
  }
  return { checkEmail: true, email: parsed.data.email };
}

export type ResetState = {
  errors?: Record<string, string>;
  /** The link was accepted, and this browser is logged in as its owner. */
  verified?: boolean;
  expired?: boolean;
};

export async function resetPassword(link: ResetLink, prev: ResetState, formData: FormData): Promise<ResetState> {
  const parsed = resetPasswordSchema.safeParse({ password: formData.get("password") });
  if (!parsed.success) return { verified: prev.verified, errors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  if (!prev.verified) {
    const checked = resetLinkSchema.safeParse(link);
    if (!checked.success) return { expired: true };
    const { error } =
      "token_hash" in checked.data
        ? await supabase.auth.verifyOtp({ type: "recovery", token_hash: checked.data.token_hash })
        : await supabase.auth.exchangeCodeForSession(checked.data.code);
    if (isOutage(error)) return { errors: { form: e.generic } };
    if (error) return { expired: true };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  // Choosing the old password again is fine: they know it now, and are logged in.
  if (error?.name === "AuthSessionMissingError") return { expired: true };
  if (error && error.code !== "same_password") {
    return { verified: true, errors: { form: authErrorMessage(error.code) } };
  }
  // Whoever is logged in elsewhere with the old password is logged out.
  const { error: othersError } = await supabase.auth.signOut({ scope: "others" });
  if (othersError) console.error(`Log out other devices: ${othersError.code ?? othersError.name}`);
  redirect("/dashboard");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

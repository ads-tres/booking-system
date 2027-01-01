import Link from "next/link";
import { useId, type ComponentProps, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { strings } from "@/lib/strings";

const button =
  "relative flex items-center justify-center gap-2 text-center font-semibold disabled:opacity-60";

// One navy button per screen: the next thing to do.
export const buttonStyles = {
  primary: `${button} min-h-13.5 w-full rounded-xl bg-navy px-5 py-2 text-[1.0625rem] text-white hover:bg-navy-dark`,
  // The same size, for a second choice on a grey panel.
  onPanel: `${button} min-h-13.5 w-full rounded-xl bg-white px-5 py-2 text-[1.0625rem] text-navy hover:bg-navy-tint`,
  secondary: `${button} min-h-12 w-full rounded-[10px] bg-mist px-4 py-2 text-navy hover:bg-navy-tint`,
  outline: `${button} min-h-12 w-full rounded-[10px] border border-taken bg-white px-4 py-2 text-navy hover:bg-mist`,
  // Beside a page title.
  small: `${button} h-11 shrink-0 rounded-[14px] pr-4 pl-3 text-[0.9375rem]`,
  // Inside a card, two in a row.
  choice: `${button} h-11 rounded-xl border px-1.5 text-[0.9375rem]`,
  link: "inline-flex min-h-11 items-center font-semibold text-navy hover:text-navy-dark",
} as const;

export const roundButton = "flex shrink-0 items-center justify-center rounded-full bg-mist hover:bg-navy-tint";
export const iconButton = `${roundButton} size-11 text-ink`;

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 28 28" aria-hidden className="size-7">
        <rect width="28" height="28" rx="9" fill="#3b5b85" />
        <rect x="6" y="7" width="16" height="4" rx="2" fill="#fff" />
        <rect x="6" y="13" width="10" height="8" rx="2" fill="#e6cb94" />
      </svg>
      <span className="title-screen">{strings.appName}</span>
    </span>
  );
}

// Login, signup, passwords and setting up the business.
export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <header className="px-5 pt-5">
        <Link href="/" className="inline-flex min-h-11 items-center">
          <Logo />
        </Link>
      </header>
      <main className="flex flex-1 flex-col px-5 pt-5">
        <h1 className="title-page">{title}</h1>
        {subtitle && <p className="mt-2 text-balance text-slate">{subtitle}</p>}
        <div className="mt-5 flex flex-1 flex-col">{children}</div>
      </main>
    </div>
  );
}

// The top of a screen that belongs to another one: a way back, and what this is.
export function ScreenHeader({ back, title, sub }: { back: ReactNode; title: string; sub?: string }) {
  return (
    <header className="flex items-center gap-3 px-5 pt-6">
      {back}
      <div className="min-w-0 flex-1">
        <h1 className="title-screen">{title}</h1>
        {sub && <p className="truncate text-sm text-slate">{sub}</p>}
      </div>
    </header>
  );
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} prefetch={false} aria-label={label} className={iconButton}>
      <Icon name="back" className="size-5.5" />
    </Link>
  );
}

// Holds the next step, always in reach of the thumb.
export function BottomBar({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`sticky bottom-0 z-10 mt-auto border-t border-line bg-white px-5 pt-3 pb-4.5 ${className}`}>
      {children}
    </div>
  );
}

type FieldProps = ComponentProps<"input"> & {
  label: string;
  name: string;
  error?: string;
  hint?: string;
  prefix?: string;
};

export function Field({ label, name, id, error, hint, prefix, className, ...input }: FieldProps) {
  // Not the name: Next.js keeps the previous page hidden in the document, so two pages
  // with an "email" field would share an id, and screen readers would read both labels.
  const uniqueId = useId();
  const inputId = id ?? uniqueId;
  const describedBy = [hint && `${inputId}-hint`, error && `${inputId}-error`].filter(Boolean).join(" ");
  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1.5 block text-[0.9375rem] leading-5 font-semibold">
        {label}
      </label>
      <div
        className={`flex min-h-13.5 items-stretch overflow-hidden rounded-[10px] border bg-white outline-offset-2 outline-navy has-focus-visible:outline-3 ${
          error ? "border-burgundy" : "border-field"
        }`}
      >
        {prefix && (
          <span className="flex items-center bg-mist pr-1 pl-3 text-sm text-slate select-none">{prefix}</span>
        )}
        <input
          id={inputId}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={`min-w-0 flex-1 bg-transparent text-[1.0625rem] outline-none focus-visible:outline-none ${prefix ? "px-2" : "px-4"}`}
          {...input}
        />
      </div>
      {hint && (
        <p id={`${inputId}-hint`} className="mt-1.5 text-sm break-words text-slate">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${inputId}-error`} className="mt-1.5 text-sm font-medium text-burgundy">
          {error}
        </p>
      )}
    </div>
  );
}

export function SubmitButton({ pending, children, pendingText }: { pending: boolean; children: ReactNode; pendingText: string }) {
  return (
    <button type="submit" disabled={pending} className={buttonStyles.primary}>
      {pending ? pendingText : children}
    </button>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl bg-burgundy-tint px-4 py-3 text-[0.9375rem] leading-5.5 text-burgundy">
      {message}
    </p>
  );
}

// On or off. The label says what it switches; the button around it is larger than it looks.
export function Switch({
  on,
  label,
  disabled,
  onChange,
}: {
  on: boolean;
  label: string;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="flex h-11 w-13 shrink-0 items-center rounded-full"
    >
      <span aria-hidden className={`flex h-7.5 w-13 rounded-full p-[3px] transition-colors ${on ? "bg-navy" : "bg-field"}`}>
        <span className={`size-6 rounded-full bg-white transition-transform ${on ? "translate-x-5.5" : ""}`} />
      </span>
    </button>
  );
}

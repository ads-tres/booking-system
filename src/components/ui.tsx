import Link from "next/link";
import { useId, type ComponentProps, type ReactNode } from "react";
import { strings } from "@/lib/strings";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto w-full max-w-md px-4 py-2">
        <Link href="/" className="inline-block py-2 text-lg font-bold text-brand-700">
          {strings.appName}
        </Link>
      </header>
      <main className="mx-auto w-full max-w-md flex-1 px-4 pt-6 pb-12">
        <h1 className="text-2xl font-bold text-neutral-900">{title}</h1>
        {subtitle && <p className="mt-1 text-neutral-600">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </main>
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
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;
  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-neutral-800">
        {label}
      </label>
      <div
        className={`flex items-stretch overflow-hidden rounded-xl border bg-white focus-within:ring-2 focus-within:ring-brand-600 ${
          error ? "border-red-500" : "border-neutral-300"
        }`}
      >
        {prefix && (
          <span className="flex items-center bg-neutral-50 pl-3 text-sm text-neutral-500 select-none">
            {prefix}
          </span>
        )}
        <input
          id={inputId}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="min-w-0 flex-1 bg-transparent px-3 py-3 text-base outline-none"
          {...input}
        />
      </div>
      {error ? (
        <p id={`${inputId}-error`} className="mt-1 text-sm text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1 text-sm text-neutral-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function SubmitButton({ pending, children, pendingText }: { pending: boolean; children: ReactNode; pendingText: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-xl bg-brand-700 px-5 py-3 font-semibold text-white hover:bg-brand-900 disabled:opacity-60"
    >
      {pending ? pendingText : children}
    </button>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
      {message}
    </p>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { strings } from "@/lib/strings";

const t = strings.common;

export const metadata: Metadata = { title: t.notFoundTitle };

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 pt-20 pb-12 text-center">
      <h1 className="text-2xl font-bold text-neutral-900">{t.notFoundTitle}</h1>
      <p className="mt-2 text-neutral-600">{t.notFoundBody}</p>
      <Link
        href="/"
        className="mt-6 inline-block rounded-xl bg-brand-700 px-5 py-3 font-semibold text-white hover:bg-brand-900"
      >
        {t.home}
      </Link>
    </main>
  );
}

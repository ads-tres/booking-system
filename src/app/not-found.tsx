import type { Metadata } from "next";
import Link from "next/link";
import { buttonStyles } from "@/components/ui";
import { strings } from "@/lib/strings";

const t = strings.common;

export const metadata: Metadata = { title: t.notFoundTitle };

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 pt-20 pb-12 text-center">
      <h1 className="title-page">{t.notFoundTitle}</h1>
      <p className="mt-2 text-slate">{t.notFoundBody}</p>
      <Link href="/" className={`mt-6 ${buttonStyles.primary}`}>
        {t.home}
      </Link>
    </main>
  );
}

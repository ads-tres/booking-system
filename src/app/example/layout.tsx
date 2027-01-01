import type { Metadata } from "next";
import Link from "next/link";
import { BookingShell } from "@/components/booking/shell";
import { strings } from "@/lib/strings";

const t = strings.example;

// A made-up shop should not turn up in search engines.
export const metadata: Metadata = { title: t.title, robots: { index: false } };

export default function ExampleLayout({ children }: LayoutProps<"/example">) {
  return (
    <>
      <p className="border-b border-honey-line bg-honey-tint px-5 py-2 text-center text-[0.9375rem] leading-5.5 text-balance">
        {t.notice}{" "}
        <Link href="/signup" className="inline-block py-1 font-semibold text-navy underline">
          {t.create}
        </Link>
      </p>
      <BookingShell>{children}</BookingShell>
    </>
  );
}

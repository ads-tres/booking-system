import Link from "next/link";
import { strings } from "@/lib/strings";

const t = strings.landing;

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4">
        <span className="text-lg font-bold text-brand-700">{strings.appName}</span>
        <Link
          href="/login"
          className="rounded-lg px-3 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50"
        >
          {t.ctaSecondary}
        </Link>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-5xl px-4 pt-10 pb-14 sm:pt-20">
          <p className="mb-3 text-sm font-medium tracking-wide text-brand-600 uppercase">
            {strings.tagline}
          </p>
          <h1 className="max-w-xl text-4xl leading-tight font-bold text-neutral-900 sm:text-5xl">
            {t.heroTitle}
          </h1>
          <p className="mt-4 max-w-lg text-lg text-neutral-600">{t.heroBody}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/signup"
              className="rounded-xl bg-brand-700 px-5 py-3 text-center font-semibold text-white hover:bg-brand-900"
            >
              {t.ctaPrimary}
            </Link>
            <Link
              href="/login"
              className="rounded-xl border border-neutral-300 px-5 py-3 text-center font-semibold text-neutral-800 hover:bg-neutral-50"
            >
              {t.ctaSecondary}
            </Link>
          </div>
        </section>

        <section className="bg-brand-50 py-14">
          <div className="mx-auto max-w-5xl px-4">
            <h2 className="text-2xl font-bold text-neutral-900">{t.howTitle}</h2>
            <ol className="mt-6 grid gap-4 sm:grid-cols-3">
              {t.steps.map((step, i) => (
                <li key={step.title} className="rounded-2xl bg-white p-5 shadow-sm">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-700 text-sm font-bold text-white">
                    {i + 1}
                  </span>
                  <h3 className="mt-3 font-semibold text-neutral-900">{step.title}</h3>
                  <p className="mt-1 text-sm text-neutral-600">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 py-14">
          <h2 className="text-2xl font-bold text-neutral-900">{t.forTitle}</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {t.forList.map((item) => (
              <li
                key={item}
                className="rounded-full border border-brand-100 bg-white px-4 py-2 text-sm text-brand-900"
              >
                {item}
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t border-neutral-200 py-6 text-center text-sm text-neutral-500">
        {t.footer}
      </footer>
    </div>
  );
}

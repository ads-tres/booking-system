import Link from "next/link";
import street from "@/images/street.svg";
import tero from "@/images/tero-flying.webp";
import { LinkPending } from "@/components/link-pending";
import { Picture } from "@/components/picture";
import { buttonStyles, Logo } from "@/components/ui";
import { strings } from "@/lib/strings";

const t = strings.landing;
const column = "mx-auto w-full max-w-5xl px-5";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className={`${column} flex items-center justify-between pt-5`}>
        <Logo />
        <Link href="/login" className={buttonStyles.link}>
          {t.ctaSecondary}
        </Link>
      </header>

      <main className="flex-1">
        <section className={`${column} pt-6.5 sm:pt-12`}>
          <h1 className="max-w-xl font-serif text-[2.75rem] leading-[1.02] font-semibold tracking-[-0.01em] sm:text-6xl">
            {t.heroTitle}
          </h1>
          <p className="mt-3.5 max-w-[34em] text-[1.0625rem] leading-6.5 text-slate">{t.heroBody}</p>
          <Link href="/signup" className={`mt-5 max-w-105 ${buttonStyles.primary}`}>
            {t.ctaPrimary}
            <LinkPending />
          </Link>
        </section>

        <div className="relative mt-6.5 overflow-hidden bg-sky pt-32">
          <Picture src={street} preload className="h-59 w-full object-cover object-[50%_100%] sm:h-80" />
          <Picture src={tero} preload className="absolute top-3.5 left-[calc(50%-150px)] h-59 w-auto max-w-none" />
        </div>

        <section className={`${column} pt-8 sm:pt-14`}>
          <h2 className="font-serif text-[1.75rem] leading-8.5 font-semibold tracking-[-0.01em]">{t.howTitle}</h2>
          <ol className="mt-4.5 grid gap-5 sm:grid-cols-3 sm:gap-8">
            {t.steps.map((step, i) => (
              <li key={step.title} className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-3.5">
                <span
                  aria-hidden
                  className="flex size-11 items-center justify-center rounded-full border border-taken font-serif text-xl font-semibold text-navy"
                >
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-lg leading-6 font-semibold">{step.title}</h3>
                  <p className="mt-0.5 text-slate">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <div className={`${column} pt-8.5 sm:pt-14`}>
          <section className="rounded-[18px] bg-mist px-5 py-5.5">
            <h2 className="title-section">{t.forTitle}</h2>
            <p className="mt-1.5 text-[1.0625rem] leading-6.75">{t.forList}</p>
            <Link href="/example" className={`mt-4 max-w-105 ${buttonStyles.onPanel}`}>
              {t.example}
              <LinkPending />
            </Link>
          </section>
        </div>
      </main>

      <footer className={`${column} pt-6.5 pb-7 text-[0.9375rem] leading-5.5 text-slate`}>{t.footer}</footer>
    </div>
  );
}

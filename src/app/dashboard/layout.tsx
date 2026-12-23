import Link from "next/link";
import { Suspense } from "react";
import { logout } from "../(auth)/actions";
import { requireBusiness } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { DashboardNav } from "./nav";

// The frame is static and loads instantly; parts that read the session stream in.
export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="flex flex-1 flex-col bg-neutral-50">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/dashboard" className="min-w-0">
            <span className="block text-xs font-semibold text-brand-700">{strings.appName}</span>
            <Suspense fallback={<span className="block h-6 w-32 animate-pulse rounded bg-neutral-100" />}>
              <BusinessName />
            </Suspense>
          </Link>
          <form action={logout}>
            <button
              type="submit"
              className="rounded-lg px-3 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-100"
            >
              {strings.auth.logout}
            </button>
          </form>
        </div>
        <DashboardNav />
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
      </main>
    </div>
  );
}

async function BusinessName() {
  const { business } = await requireBusiness();
  return <span className="block truncate font-semibold text-neutral-900">{business.name}</span>;
}

function PageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="h-8 w-2/3 animate-pulse rounded bg-neutral-200" />
      <div className="h-14 animate-pulse rounded-xl bg-neutral-200" />
    </div>
  );
}

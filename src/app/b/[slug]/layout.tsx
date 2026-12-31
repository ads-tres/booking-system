import { Suspense } from "react";

// The public booking pages: one narrow column, made for a phone.
export default function BookingLayout({ children }: LayoutProps<"/b/[slug]">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 pt-6 pb-12">
      <Suspense fallback={<Skeleton />}>{children}</Suspense>
    </main>
  );
}

function Skeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="h-8 w-2/3 animate-pulse rounded bg-neutral-200" />
      <div className="h-4 w-1/2 animate-pulse rounded bg-neutral-100" />
      <div className="h-20 animate-pulse rounded-2xl bg-neutral-100" />
      <div className="h-20 animate-pulse rounded-2xl bg-neutral-100" />
    </div>
  );
}

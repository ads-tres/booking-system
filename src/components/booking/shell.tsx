import { Suspense, type ReactNode } from "react";

// The public booking pages: one narrow column, made for a phone.
export function BookingShell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <Suspense fallback={<Skeleton />}>{children}</Suspense>
    </main>
  );
}

function Skeleton() {
  return (
    <div className="animate-pulse" aria-busy="true">
      <div className="aspect-[360/186] bg-sky" />
      <div className="space-y-3 px-5 pt-5">
        <div className="h-8 w-2/3 rounded-lg bg-line" />
        <div className="h-4 w-1/2 rounded bg-mist" />
        <div className="h-16 rounded-xl bg-mist" />
        <div className="h-16 rounded-xl bg-mist" />
      </div>
    </div>
  );
}

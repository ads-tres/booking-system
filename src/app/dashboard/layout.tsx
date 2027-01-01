import { Suspense } from "react";
import { DashboardNav } from "./nav";

// The tabs are static and load instantly; the page streams in (see loading.tsx).
export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col">{children}</main>
      {/* No fallback: the one page whose address isn't known in advance (editing a
          service) has no tabs. */}
      <Suspense fallback={null}>
        <DashboardNav />
      </Suspense>
    </div>
  );
}

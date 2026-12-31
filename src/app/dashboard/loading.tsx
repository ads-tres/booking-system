// Shown at once when a tab is tapped, so a slow connection never looks like a dead button.
export default function DashboardLoading() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="h-8 w-1/2 animate-pulse rounded bg-neutral-200" />
      <div className="h-28 animate-pulse rounded-2xl bg-neutral-200" />
      <div className="h-28 animate-pulse rounded-2xl bg-neutral-200" />
    </div>
  );
}

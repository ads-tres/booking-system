// Shown at once when a tab is tapped, so a slow connection never looks like a dead button.
export default function DashboardLoading() {
  return (
    <div className="animate-pulse space-y-3 px-5 pt-6.5" aria-busy="true">
      <div className="h-9 w-2/5 rounded-lg bg-line" />
      <div className="h-5 w-3/5 rounded bg-mist" />
      <div className="!mt-6 h-16 rounded-xl bg-mist" />
      <div className="h-16 rounded-xl bg-mist" />
      <div className="h-16 rounded-xl bg-mist" />
    </div>
  );
}

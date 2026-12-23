// 1500 -> "1,500 ETB"
export function formatPrice(etb: number): string {
  return `${etb.toLocaleString("en-US")} ETB`;
}

// 30 -> "30 min", 60 -> "1 h", 90 -> "1 h 30 min"
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

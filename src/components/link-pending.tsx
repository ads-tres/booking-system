"use client";

import { useLinkStatus } from "next/link";

// Dims the tapped link while the next view loads, so slow connections still feel
// responsive. Put it inside a <Link> with `relative`.
export function LinkPending() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span aria-hidden className="absolute inset-0 animate-pulse rounded-[inherit] bg-navy/25" />
  ) : null;
}

"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Owners keep the dashboard open on their phone. Load new bookings when they come
// back to it, so the list is never hours old.
export function RefreshOnReturn() {
  const router = useRouter();
  useEffect(() => {
    const onChange = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, [router]);
  return null;
}

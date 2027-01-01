"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonStyles } from "@/components/ui";

// Dims while the next step loads, so a tap on a slow connection gets an answer at once.
export function NextStepButton({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonStyles.primary}>
      {children}
      {pending && <span aria-hidden className="absolute inset-0 animate-pulse rounded-[inherit] bg-white/40" />}
    </button>
  );
}

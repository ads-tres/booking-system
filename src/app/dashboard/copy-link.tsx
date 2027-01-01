"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { strings } from "@/lib/strings";

const t = strings.dashboard;

// `className` is one of the button styles.
export function CopyLink({ url, label = t.copyLink, className }: { url: string; label?: string; className: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Not allowed here (an old browser, or one inside another app): show it to copy by hand.
      window.prompt(t.copyByHand, url);
    }
  };

  return (
    <button type="button" onClick={copy} className={className}>
      <Icon name="link" />
      <span aria-live="polite">{copied ? t.copied : label}</span>
    </button>
  );
}

"use client";

import { useState } from "react";
import { strings } from "@/lib/strings";

export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white p-2">
      <span className="min-w-0 flex-1 truncate px-2 text-sm text-neutral-800">{url}</span>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            // Clipboard not available (old browser or not HTTPS); the link is still visible.
          }
        }}
        className="shrink-0 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-900"
      >
        {copied ? strings.dashboard.copied : strings.dashboard.copy}
      </button>
    </div>
  );
}

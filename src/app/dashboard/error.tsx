"use client";

import { ErrorMessage } from "@/components/error-message";

// Keeps the header and tabs when only the page itself failed.
export default function DashboardError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorMessage retry={retry} />;
}

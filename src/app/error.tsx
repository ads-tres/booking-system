"use client";

import { ErrorMessage } from "@/components/error-message";

export default function AppError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto w-full max-w-md flex-1">
      <ErrorMessage retry={retry} />
    </main>
  );
}

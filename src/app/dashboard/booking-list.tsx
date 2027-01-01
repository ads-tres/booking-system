"use client";

import { useState } from "react";
import { BookingRow, type BookingView } from "./booking-row";

export type ListRow =
  | { kind: "booking"; booking: BookingView }
  | { kind: "free" | "break"; time: string; text: string };

// One day from top to bottom. The next booking is open, ready to be marked.
export function BookingList({ rows, next }: { rows: ListRow[]; next?: string }) {
  // Undefined until something is tapped, and again after a change: then it follows `next`.
  const [chosen, setChosen] = useState<string | null>();
  const open = chosen === undefined ? next : chosen;

  return (
    <ul className="space-y-2">
      {rows.map((row) =>
        row.kind === "booking" ? (
          <BookingRow
            key={row.booking.id}
            booking={row.booking}
            isNext={row.booking.id === next}
            isOpen={row.booking.id === open}
            onToggle={() => setChosen(row.booking.id === open ? null : row.booking.id)}
            onChanged={() => setChosen(undefined)}
          />
        ) : (
          <li key={`${row.kind} ${row.time}`} className="grid grid-cols-[3.75rem_minmax(0,1fr)] py-0.5 text-[0.9375rem] leading-5.5 text-slate">
            <span className="font-semibold">{row.time}</span>
            <span className="pl-3.5">{row.text}</span>
          </li>
        ),
      )}
    </ul>
  );
}

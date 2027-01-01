import { barTicks } from "@/lib/day";
import { formatMinute } from "@/lib/format";
import type { OpenHours, Span } from "@/lib/slots";

export type Block = Span & { color: string }; // color: a background class

type Props = {
  hours: Pick<OpenHours, "open" | "close">;
  blocks: Block[];
  label: string;
  // Without the times under it, lower and on a white background, for inside a panel.
  plain?: boolean;
};

// The opening hours as one bar, with coloured blocks for what fills them.
export function DayBar({ hours, blocks, label, plain }: Props) {
  const { open, close } = hours;
  const percent = (minutes: number) => `${(minutes / (close - open)) * 100}%`;
  const ticks = barTicks(hours);
  return (
    <div>
      <div
        role="img"
        aria-label={label}
        className={`relative overflow-hidden rounded-full ${plain ? "h-5 bg-white" : "h-6.5 bg-bar"}`}
      >
        {blocks.map((block, i) => {
          const start = Math.max(block.start, open);
          const end = Math.min(block.end, close);
          return end > start ? (
            <span
              key={i}
              className={`absolute inset-y-0 rounded-[3px] ${block.color}`}
              style={{ left: percent(start - open), width: percent(end - start) }}
            />
          ) : null;
        })}
      </div>
      {!plain && (
        <div aria-hidden className="relative mt-1 h-4.5 text-[0.8125rem] leading-4.5 text-slate">
          {ticks.map((minute, i) => (
            <span
              key={minute}
              className={`absolute ${i === 0 ? "" : i === ticks.length - 1 ? "-translate-x-full" : "-translate-x-1/2"}`}
              style={{ left: percent(minute - open) }}
            >
              {formatMinute(minute)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

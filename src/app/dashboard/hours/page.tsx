import { formatShortDay } from "@/lib/format";
import { requireBusiness } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { todayIn } from "@/lib/time";
import { ClosedDates } from "./closed-dates";
import { HoursForm, type DayHours } from "./hours-form";

const t = strings.hours;

export const metadata = { title: t.title };

type HoursRow = {
  day_of_week: number;
  is_closed: boolean;
  open_time: string | null;
  close_time: string | null;
  break_start: string | null;
  break_end: string | null;
};

// Postgres returns "09:00:00"; time inputs use "09:00".
const hhmm = (time: string | null | undefined, fallback: string) => time?.slice(0, 5) ?? fallback;

export default async function HoursPage() {
  const { supabase, business } = await requireBusiness();
  const today = todayIn(business.timezone);

  const [hours, closedDates] = await Promise.all([
    supabase
      .from("working_hours")
      .select("day_of_week, is_closed, open_time, close_time, break_start, break_end")
      .eq("business_id", business.id)
      .returns<HoursRow[]>(),
    supabase
      .from("closed_dates")
      .select("id, closed_on")
      .eq("business_id", business.id)
      .gte("closed_on", today)
      .order("closed_on", { ascending: true })
      .returns<{ id: string; closed_on: string }[]>(),
  ]);

  // Never show made-up hours: saving them would replace the real ones.
  if (hours.error) throw new Error(`Could not load hours: ${hours.error.message}`);
  if (closedDates.error) throw new Error(`Could not load closed dates: ${closedDates.error.message}`);

  const week: DayHours[] = Array.from({ length: 7 }, (_, day) => {
    const row = hours.data.find((h) => h.day_of_week === day);
    return {
      // No row means customers can't book that day, so it is closed.
      closed: row?.is_closed ?? true,
      open: hhmm(row?.open_time, "09:00"),
      close: hhmm(row?.close_time, "18:00"),
      hasBreak: Boolean(row?.break_start),
      breakStart: hhmm(row?.break_start, "12:00"),
      breakEnd: hhmm(row?.break_end, "13:00"),
    };
  });

  const thisYear = today.slice(0, 4);
  const label = (date: string) =>
    date.startsWith(thisYear) ? formatShortDay(date) : `${formatShortDay(date)} ${date.slice(0, 4)}`;

  return (
    <div className="flex flex-1 flex-col">
      <header className="px-5 pt-6.5">
        <h1 className="title-page">{t.title}</h1>
        <p className="mt-0.5 text-[0.9375rem] leading-5.5 text-slate">{t.subtitle}</p>
      </header>
      <HoursForm initial={week}>
        <ClosedDates today={today} dates={closedDates.data.map((d) => ({ id: d.id, label: label(d.closed_on) }))} />
      </HoursForm>
    </div>
  );
}

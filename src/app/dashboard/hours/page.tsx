import { FormError } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { requireBusiness } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { todayIn } from "@/lib/time";
import { ClosedDates } from "./closed-dates";
import { HoursForm, type DayHours } from "./hours-form";

const t = strings.hours;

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

  const header = (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900">{t.title}</h1>
      <p className="mt-1 text-sm text-neutral-600">{t.subtitle}</p>
    </div>
  );

  // Never show made-up hours: saving them would replace the real ones.
  if (hours.error || closedDates.error) {
    return (
      <div className="space-y-6">
        {header}
        <FormError message={t.loadError} />
      </div>
    );
  }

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

  return (
    <div className="space-y-8">
      <div className="space-y-6">
        {header}
        <HoursForm initial={week} />
      </div>
      <ClosedDates
        today={today}
        dates={closedDates.data.map((d) => ({ id: d.id, label: formatDate(d.closed_on) }))}
      />
    </div>
  );
}

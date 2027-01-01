import { calendarFile } from "@/lib/calendar";
import { getConfirmation } from "@/lib/public-booking";

type Context = RouteContext<"/b/[slug]/confirmed/[bookingId]/calendar">;

// "Add to calendar" on the confirmation page. iPhones show the event; Android phones
// download the file and open it with the calendar app.
export async function GET(_request: Request, { params }: Context) {
  const booking = await getConfirmation((await params).bookingId);
  if (!booking || booking.status !== "confirmed") return new Response(null, { status: 404 });

  const file = calendarFile({
    id: booking.booking_id,
    start: new Date(booking.start_at),
    end: new Date(booking.end_at),
    title: `${booking.service_name}, ${booking.business_name}`,
    place: booking.business_address,
    notes: booking.business_phone,
  });
  return new Response(file, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="booking.ics"',
      "X-Robots-Tag": "noindex",
    },
  });
}

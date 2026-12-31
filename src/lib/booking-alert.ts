import "server-only";
import { formatDate } from "@/lib/format";
import { strings } from "@/lib/strings";
import { createPublicClient } from "@/lib/supabase/public";
import { openChat, sendMessage, telegramReady } from "@/lib/telegram";
import { formatEthiopianTime, formatTime, todayIn } from "@/lib/time";

type Customer = { customer_name: string; customer_phone: string; start_at: string };
type Target = { business_id: string; chat: string; timezone: string; service_name: string };

export function alertText(booking: Customer, service: string, timezone: string): string {
  const start = new Date(booking.start_at);
  const local = formatEthiopianTime(start, timezone);
  const time = formatTime(start, timezone) + (local ? ` (${strings.booking.localTime(local)})` : "");
  return strings.alerts.newBooking({
    name: booking.customer_name,
    phone: booking.customer_phone,
    service,
    date: formatDate(todayIn(timezone, start)),
    time,
  });
}

// Tells the owner about a booking a customer just made. Never throws: the booking is
// already made, and it is on the dashboard whether or not this message arrives.
export async function sendBookingAlert(bookingId: string, booking: Customer): Promise<void> {
  if (!telegramReady()) return;
  try {
    const { data, error } = await createPublicClient().rpc("claim_booking_alert", {
      p_booking_id: bookingId,
    });
    if (error) throw new Error(error.message);
    const target = (data as Target[])[0];
    if (!target) return; // not connected, or already told
    const chat = openChat(target.chat, target.business_id);
    if (chat === null) throw new Error("the Telegram link can't be read; the owner must connect again");
    const sent = await sendMessage(chat, alertText(booking, target.service_name, target.timezone));
    if (sent !== "sent") throw new Error(`message ${sent}`);
  } catch (error) {
    console.error(`Booking alert for ${bookingId}: ${error instanceof Error ? error.message : error}`);
  }
}

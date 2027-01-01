import { BookingSteps } from "@/components/booking/booking-steps";
import { requireBusiness } from "@/lib/owner";
import { bookingSource } from "@/lib/public-booking";
import { strings } from "@/lib/strings";
import { bookAsOwner } from "./actions";

export const metadata = { title: strings.addBooking.title };

export default async function AddBookingPage({ searchParams }: PageProps<"/dashboard/bookings/new">) {
  const query = await searchParams;
  const { business } = await requireBusiness();
  return (
    <BookingSteps
      business={business}
      source={bookingSource(business)}
      path="/dashboard/bookings/new"
      query={query}
      action={bookAsOwner}
      forOwner
    />
  );
}

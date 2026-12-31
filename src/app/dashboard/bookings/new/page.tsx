import { BookingSteps } from "@/components/booking/booking-steps";
import { requireBusiness } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { bookAsOwner } from "./actions";

const t = strings.addBooking;

export const metadata = { title: t.title };

export default async function AddBookingPage({ searchParams }: PageProps<"/dashboard/bookings/new">) {
  const query = await searchParams;
  const { business } = await requireBusiness();
  return (
    <div className="mx-auto max-w-md space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">{t.title}</h1>
        <p className="mt-1 text-sm text-neutral-600">{t.subtitle}</p>
      </div>
      <BookingSteps business={business} path="/dashboard/bookings/new" query={query} action={bookAsOwner} forOwner />
    </div>
  );
}

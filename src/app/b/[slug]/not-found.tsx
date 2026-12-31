import { strings } from "@/lib/strings";

export default function BookingNotFound() {
  return (
    <div className="pt-10 text-center">
      <h1 className="text-2xl font-bold text-neutral-900">{strings.booking.notFoundTitle}</h1>
      <p className="mt-2 text-neutral-600">{strings.booking.notFoundBody}</p>
    </div>
  );
}

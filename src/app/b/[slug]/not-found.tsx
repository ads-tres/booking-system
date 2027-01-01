import { strings } from "@/lib/strings";

export default function BookingNotFound() {
  return (
    <div className="px-5 pt-16 text-center">
      <h1 className="title-page">{strings.booking.notFoundTitle}</h1>
      <p className="mt-2 text-balance text-slate">{strings.booking.notFoundBody}</p>
    </div>
  );
}

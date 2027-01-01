import Link from "next/link";
import { redirect } from "next/navigation";
import { Booked } from "@/components/booking/booked";
import { LinkPending } from "@/components/link-pending";
import { buttonStyles } from "@/components/ui";
import { exampleBusiness, exampleSchedule, exampleServices } from "@/lib/example";
import { openingHours } from "@/lib/slots";
import { strings } from "@/lib/strings";
import { todayIn } from "@/lib/time";
import { bookingSchema } from "@/lib/validation";

const t = strings.example;

export default async function ExampleBookedPage({ searchParams }: PageProps<"/example/booked">) {
  const query = await searchParams;
  const service = exampleServices.find((s) => s.id === query.service);
  const at = bookingSchema.shape.start_at.safeParse(query.at);
  if (!service || !at.success) redirect("/example");

  const { name, address, timezone } = exampleBusiness;
  const start = new Date(at.data);
  const date = todayIn(timezone, start);
  const { workingHours } = await exampleSchedule(date, date);

  return (
    <Booked
      booking={{
        business_name: name,
        business_address: address,
        timezone,
        service_name: service.name,
        price: service.price,
        start_at: at.data,
        end_at: new Date(start.getTime() + service.duration_minutes * 60_000).toISOString(),
        status: "confirmed",
        customer_name: "",
      }}
      hours={openingHours(date, workingHours, [])}
    >
      <p className="mx-2 my-3.5 text-center text-[0.9375rem] leading-5.5 text-balance text-slate">{t.booked}</p>
      <div className="mt-auto flex flex-col gap-1 pt-2">
        <Link href="/signup" className={buttonStyles.primary}>
          {t.create}
          <LinkPending />
        </Link>
        <Link href="/example" className={`relative ${buttonStyles.link} justify-center rounded-xl`}>
          {t.again}
          <LinkPending />
        </Link>
      </div>
    </Booked>
  );
}

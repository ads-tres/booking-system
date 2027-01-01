import { BookingSteps } from "@/components/booking/booking-steps";
import { exampleBusiness, exampleSchedule, exampleServices } from "@/lib/example";
import { bookExample } from "./actions";

const source = { services: async () => exampleServices, schedule: exampleSchedule };

// The real booking steps with a made-up shop, for owners who want to see it first.
export default async function ExamplePage({ searchParams }: PageProps<"/example">) {
  return (
    <BookingSteps
      business={exampleBusiness}
      source={source}
      path="/example"
      query={await searchParams}
      action={bookExample}
    />
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookingSteps } from "@/components/booking/booking-steps";
import { getPublicBusiness } from "@/lib/public-booking";
import { strings } from "@/lib/strings";
import { bookAsCustomer } from "./actions";

const t = strings.booking;

export async function generateMetadata({ params }: PageProps<"/b/[slug]">): Promise<Metadata> {
  const business = await getPublicBusiness((await params).slug);
  return business ? { title: t.metaTitle(business.name) } : { title: t.notFoundTitle };
}

export default async function BookingPage({ params, searchParams }: PageProps<"/b/[slug]">) {
  const { slug } = await params;
  const query = await searchParams;
  const business = await getPublicBusiness(slug);
  if (!business) notFound();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold break-words text-neutral-900">{business.name}</h1>
        {business.address && <p className="mt-1 break-words text-neutral-600">{business.address}</p>}
        {business.phone && (
          <a
            href={`tel:${business.phone.replaceAll(" ", "")}`}
            className="inline-block py-2 font-medium text-brand-700"
          >
            {business.phone}
          </a>
        )}
      </header>
      <BookingSteps
        business={business}
        path={`/b/${business.slug}`}
        query={query}
        action={bookAsCustomer.bind(null, business.slug)}
      />
    </div>
  );
}

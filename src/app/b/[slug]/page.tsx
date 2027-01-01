import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookingSteps } from "@/components/booking/booking-steps";
import { bookingSource, getPublicBusiness } from "@/lib/public-booking";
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
    <BookingSteps
      business={business}
      source={bookingSource(business)}
      path={`/b/${business.slug}`}
      query={query}
      action={bookAsCustomer.bind(null, business.slug)}
    />
  );
}

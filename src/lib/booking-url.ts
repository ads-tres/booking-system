import "server-only";
import { headers } from "next/headers";

// Where this app is reachable, taken from the request, for example "qetero.et".
export async function getHost(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-host") ?? h.get("host") ?? "";
}

// The full link an owner shares with customers.
export async function getBookingUrl(slug: string): Promise<string> {
  const proto = (await headers()).get("x-forwarded-proto") ?? "http";
  return `${proto}://${await getHost()}/b/${slug}`;
}

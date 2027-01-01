import { BookingShell } from "@/components/booking/shell";

export default function BookingLayout({ children }: LayoutProps<"/b/[slug]">) {
  return <BookingShell>{children}</BookingShell>;
}

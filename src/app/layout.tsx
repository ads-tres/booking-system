import type { Metadata, Viewport } from "next";
import { Libre_Franklin, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import { strings } from "@/lib/strings";

// Downloaded when the site is built and served with it: phones never ask Google.
// Text shows at once in the phone's own font, and Amharic always uses that one.
const franklin = Libre_Franklin({ subsets: ["latin"], variable: "--font-franklin" });
const sourceSerif = Source_Serif_4({ subsets: ["latin"], weight: "600", variable: "--font-source-serif" });

export const metadata: Metadata = {
  title: {
    default: `${strings.appName} · ${strings.tagline}`,
    template: `%s · ${strings.appName}`,
  },
  description: strings.landing.heroBody,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${franklin.variable} ${sourceSerif.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">{children}</body>
    </html>
  );
}

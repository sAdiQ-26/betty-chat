import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chat with Ava | Betty LaBranche Real Estate",
  description:
    "Ask about Seacoast NH listings, neighborhoods, and home values — or book a time with Betty LaBranche Real Estate, Exeter NH. Available 24/7.",
  metadataBase: new URL("https://www.bettylabrancherealtor.com"),
  openGraph: {
    title: "Chat with Ava | Betty LaBranche Real Estate",
    description:
      "Seacoast NH buying, selling, and home values — answered any time of day.",
    type: "website",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#172330",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";

// Layout of the customers' pages (/c/<shop>): signup and privacy.
// Sellito's fonts; the colors come from each shop.

const headings = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-heading",
});

const text = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-text",
});

export const metadata: Metadata = {
  title: "Tu tarjeta de sellos",
  // Customers' pages are not for search engines.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${headings.variable} ${text.variable} flex flex-1 flex-col`}>{children}</div>;
}

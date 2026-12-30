import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";

// Layout of the staff scanner (/escaner): Sellito's own brand.

const headings = Bricolage_Grotesque({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-heading" });
const text = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-text" });

export const metadata: Metadata = {
  title: "Escáner · Sellito",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#16131F",
};

export default function ScannerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${headings.variable} ${text.variable} flex flex-1 flex-col bg-tinta font-(family-name:--font-text) text-crema`}>
      {/* On a computer it stays as wide as a phone. */}
      <div className="relative mx-auto h-dvh w-full max-w-md overflow-hidden">{children}</div>
    </div>
  );
}

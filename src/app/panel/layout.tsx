import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/components/brand";
import { getPanel } from "@/lib/panel/data";
import { signOut } from "../login/actions";
import { Sidebar, TabBar } from "./nav";
import { Notice } from "./notice";

// The frame of the owner's panel: on the phone, a bar at the bottom; on a
// computer, a column on the left.

const headings = Bricolage_Grotesque({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-heading" });
const text = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-text" });

export const metadata: Metadata = {
  title: "Panel · Sellito",
  robots: { index: false, follow: false },
  // The customers' addresses (/panel/clientes/...) are not shared with
  // other sites, e.g. when opening WhatsApp.
  referrer: "same-origin",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#FFF4E8" };

export default function PanelLayout({ children }: LayoutProps<"/panel">) {
  return (
    <div className={`${headings.variable} ${text.variable} flex min-h-dvh flex-1 flex-col bg-crema font-(family-name:--font-text) text-[17px] leading-[1.4] text-tinta lg:flex-row`}>
      <Suspense>
        <Sidebar
          shopName={<Suspense fallback="Sellito"><ShopName /></Suspense>}
          signOut={
            <form action={signOut}>
              <button type="submit" className="flex min-h-11 cursor-pointer items-center gap-3 px-3.5 text-[17px]">
                <Icon name="out" size={22} />Cerrar sesión
              </button>
            </form>
          }
        />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      <Suspense><TabBar /></Suspense>
      <Suspense><Notice /></Suspense>
    </div>
  );
}

async function ShopName() {
  try {
    return (await getPanel()).shop.name;
  } catch (error) {
    unstable_rethrow(error); // "go to the login" also travels as an error
    // The database didn't answer. The frame stays up, and the page inside
    // shows its own message with "Probar de nuevo" (error.tsx).
    return "Sellito";
  }
}

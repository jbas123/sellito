"use client";

import Link from "next/link";
import { useSelectedLayoutSegments } from "next/navigation";
import type { ReactNode } from "react";
import { Icon, LogoMark, type IconName } from "@/components/brand";
import { useWindowOpen } from "./windows";

const SECTIONS: { segment: string | undefined; href: string; name: string; icon: IconName }[] = [
  { segment: undefined, href: "/panel", name: "Inicio", icon: "home" },
  { segment: "clientes", href: "/panel/clientes", name: "Clientes", icon: "people" },
  { segment: "historial", href: "/panel/historial", name: "Historial", icon: "clock" },
  { segment: "local", href: "/panel/local", name: "Mi local", icon: "shop" },
];

function useWhere() {
  const segments = useSelectedLayoutSegments().filter((s) => !s.startsWith("__"));
  return { section: segments[0] as string | undefined, windowOpen: useWindowOpen() };
}

// On a computer: the dark column on the left.
export function Sidebar({ shopName, signOut }: { shopName: ReactNode; signOut: ReactNode }) {
  const { section, windowOpen } = useWhere();
  return (
    <div inert={windowOpen} className="sticky top-0 hidden h-dvh w-58 shrink-0 flex-col gap-7 bg-tinta px-4 py-6 text-crema lg:flex">
      <div className="flex items-center gap-3 px-1.5">
        <LogoMark size={40} />
        <strong className="min-w-0 text-[19px] leading-tight break-words">{shopName}</strong>
      </div>
      <nav aria-label="Secciones" className="flex flex-col gap-1.5">
        {SECTIONS.map((s) => (
          <Link key={s.href} href={s.href} aria-current={s.segment === section ? "page" : undefined}
            className={`flex min-h-12 items-center gap-3 rounded-[14px] px-3.5 text-lg font-bold ${
              s.segment === section ? "bg-mandarina text-tinta" : "hover:bg-white/10"}`}>
            <Icon name={s.icon} size={23} />{s.name}
          </Link>
        ))}
      </nav>
      <div className="mt-auto">{signOut}</div>
    </div>
  );
}

// On the phone: the bar at the bottom.
export function TabBar() {
  const { section, windowOpen } = useWhere();
  if (windowOpen) return null;
  return (
    <nav aria-label="Secciones"
      className="sticky bottom-0 z-10 mt-auto flex border-t border-[#EADFD3] bg-white px-3.5 pt-2 pb-[max(12px,env(safe-area-inset-bottom))] lg:hidden">
      {SECTIONS.map((s) => {
        const on = s.segment === section;
        return (
          <Link key={s.href} href={s.href} aria-current={on ? "page" : undefined}
            className={`flex min-h-15 flex-1 flex-col items-center justify-center gap-0.5 text-sm ${on ? "font-bold" : "font-medium text-gris-tinta"}`}>
            <span className={`flex h-8 w-14.5 items-center justify-center rounded-full ${on ? "bg-mandarina" : ""}`}>
              <Icon name={s.icon} size={23} />
            </span>
            {s.name}
          </Link>
        );
      })}
    </nav>
  );
}

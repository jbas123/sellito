// Pieces shared by the panel's screens. On a computer (lg:) the small
// texts are a bit bigger.

import Link from "next/link";
import type { ReactNode } from "react";
import { heading, Icon, Stamp, type IconName } from "@/components/brand";
import { momentText } from "@/lib/dates";
import type { PanelEvent } from "@/lib/panel/data";
import { eventDetail, eventLook, eventText, type EventLook } from "@/lib/panel/texts";
import type { SymbolName } from "@/lib/wallet/symbols";

export const small = "text-[15px] leading-snug lg:text-[17px]";
export const card = "rounded-3xl bg-white";

export function Title({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <h1 className={`${heading} text-[34px] leading-[1.05] font-extrabold break-words lg:text-[40px] ${className}`}>{children}</h1>;
}

export function Subtitle({ children }: { children: ReactNode }) {
  return <h2 className={`${heading} text-[21px] leading-tight font-bold`}>{children}</h2>;
}

const KINDS = {
  tinta: "h-15 bg-tinta text-white text-[19px]",
  mandarina: "h-15 bg-mandarina text-tinta text-[19px]",
  rojo: "h-15 bg-[#B3261E] text-white text-[19px]",
  line: "h-13.5 border-2 border-tinta text-tinta text-[17px]",
};
export type ButtonKind = keyof typeof KINDS;

export const buttonClass = (kind: ButtonKind) =>
  `${heading} flex w-full shrink-0 cursor-pointer items-center justify-center gap-2.5 rounded-[20px] px-4.5 font-bold tracking-normal whitespace-nowrap no-underline transition-transform duration-100 active:scale-[.98] disabled:opacity-60 ${KINDS[kind]}`;

export function ButtonLink({ href, kind, icon, children, className = "" }: {
  href: string; kind: ButtonKind; icon?: IconName; children: ReactNode; className?: string;
}) {
  return (
    <Link href={href} className={`${buttonClass(kind)} ${className}`}>
      {icon && <Icon name={icon} size={22} />}
      {children}
    </Link>
  );
}

export function ManualTag() {
  return (
    <span className="shrink-0 rounded-full bg-tinta px-2.5 pt-0.5 pb-1 text-sm font-bold text-crema lg:text-base">Manual</span>
  );
}

// What the owner corrected: outlined, so it isn't mixed up with "Manual".
export function AdjustTag() {
  return (
    <span className="shrink-0 rounded-full border-2 border-tinta bg-white px-2 pb-0.5 text-sm font-bold lg:text-base">Ajuste</span>
  );
}

export function EventTag({ event: e }: { event: PanelEvent }) {
  return e.type === "adjust" ? <AdjustTag /> : isManual(e) ? <ManualTag /> : null;
}

const LOOKS: Record<EventLook, { fill: string; line: string; icon?: IconName }> = {
  stamp: { fill: "#FF7A2F", line: "#16131F" }, // with the shop's symbol
  welcome: { fill: "#FFD9BF", line: "#16131F", icon: "plus" },
  redeem: { fill: "#16131F", line: "#FFF4E8", icon: "check" },
  undone: { fill: "#DDD3C8", line: "#16131F", icon: "undo" },
  expire: { fill: "#DDD3C8", line: "#16131F", icon: "clock" },
  adjust: { fill: "#4A4458", line: "#FFF4E8", icon: "adjust" },
};

export function EventStamp({ event, symbol, className = "size-9.5" }: { event: PanelEvent; symbol: SymbolName; className?: string }) {
  const { fill, line, icon } = LOOKS[eventLook(event)];
  return <Stamp fill={fill} line={line} icon={icon} symbol={icon ? undefined : symbol} className={className} />;
}

export const isManual = (e: PanelEvent) => e.source === "manual" && !e.undoneAt;

// One movement: on the phone in three lines, on a computer in one.
export function EventRow({ event: e, symbol, when, className = "" }: {
  event: PanelEvent; symbol: SymbolName; when?: string; className?: string;
}) {
  const style = `flex items-center gap-3 border-[#EADFD3] px-3.5 py-2.5 not-first:border-t lg:min-h-14.5 lg:gap-3.5 lg:px-5 ${className}`;
  const inside = (
    <>
      <EventStamp event={e} symbol={symbol} />
      <span className="min-w-0 flex-1 lg:flex lg:items-center lg:gap-3.5">
        <strong className={`block text-[17px] leading-tight break-words lg:w-[30%] lg:text-lg ${e.customerId ? "" : "text-gris-tinta"}`}>{e.customer}</strong>
        <span className={`mt-0.5 block text-gris-tinta lg:mt-0 lg:flex-1 lg:text-tinta ${small}`}>{eventText(e)}</span>
        <span className={`block text-gris-tinta lg:w-[30%] ${small}`}>{when ?? momentText(e.at)} · {eventDetail(e)}</span>
      </span>
      <span className="flex justify-end lg:w-20"><EventTag event={e} /></span>
    </>
  );
  // A deleted customer has no page to open.
  return e.customerId
    ? <Link href={`/panel/clientes/${e.customerId}`} className={`${style} hover:bg-crema/50`}>{inside}</Link>
    : <div className={style}>{inside}</div>;
}

export function EventList({ children }: { children: ReactNode }) {
  return <div className={`${card} overflow-hidden py-1`}>{children}</div>;
}

export function Loading() {
  return <p role="status" className="p-6 text-lg text-gris-tinta">Cargando…</p>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className={`${card} p-5`}>
      <p className="text-[19px] leading-snug font-bold">{title}</p>
      {children && <p className="mt-1.5 text-gris-tinta">{children}</p>}
    </div>
  );
}

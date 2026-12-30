// Pieces shared by the scanner's screens. Sizes use dvh (the height of
// the phone's screen) so everything fits without scrolling on small phones.

import type { ReactNode } from "react";
import { SCALLOP, SYMBOLS, type SymbolName } from "@/lib/wallet/symbols";

export const heading = "font-(family-name:--font-heading) tracking-[-0.02em]";

const ICONS = {
  camera: <><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /><path d="M8 12h8" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
  undo: <><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></>,
  check: <path d="M4 12.5l5.5 5.5L20.5 6.5" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5.5l3.5 2" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  next: <path d="M9 5l7 7-7 7" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  person: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></>,
  cameraOff: <><path d="M3 3l18 18" /><path d="M9.5 5H15l1.5 2.5H19a2 2 0 0 1 2 2V17M17.5 19H5a2 2 0 0 1-2-2V9.5a2 2 0 0 1 2-2h1" /><path d="M14.5 15.2a3.5 3.5 0 0 1-4.9-4.8" /></>,
  offline: <><path d="M3 3l18 18" /><path d="M2.5 9A15 15 0 0 1 7 6.2M11 5a15 15 0 0 1 10.5 4M6 12.8a9.5 9.5 0 0 1 4-2.2M15.5 11.3a9.5 9.5 0 0 1 2.5 1.5M9.3 16.3a4.5 4.5 0 0 1 5.4 0" /><path d="M12 20h.01" /></>,
};
export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
      {ICONS[name]}
    </svg>
  );
}

// Sellito's logo mark.
export function LogoMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden className="shrink-0">
      <defs><clipPath id="logo-edge"><polygon points={SCALLOP} /></clipPath></defs>
      <polygon points={SCALLOP} fill="#FF7A2F" />
      <path d="M52 14 H21 A5 5 0 0 0 21 24 H27 A5 5 0 0 1 27 34 H-4" clipPath="url(#logo-edge)"
        fill="none" stroke="#16131F" strokeWidth="5.2" strokeLinecap="round" />
    </svg>
  );
}

// The scalloped stamp with a drawing inside: a shop symbol or an icon.
export function Stamp({ fill, line, symbol, icon, className = "" }: {
  fill: string; line: string; symbol?: SymbolName; icon?: IconName; className?: string;
}) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={`shrink-0 ${className}`}>
      <polygon points={SCALLOP} fill={fill} />
      <g transform="translate(13,13.5) scale(0.92)" fill="none" stroke={line} strokeWidth={2.6}
        strokeLinecap="round" strokeLinejoin="round">
        {symbol ? SYMBOLS[symbol] : icon ? ICONS[icon] : null}
      </g>
    </svg>
  );
}

// The stamp on top of a screen. "press" = it lands like a real stamp.
export function BigStamp({ press = false, ...stamp }: {
  symbol?: SymbolName; icon?: IconName; press?: boolean;
}) {
  return (
    <Stamp fill="#16131F" line="#FFF4E8" {...stamp}
      className={press
        ? "size-[clamp(104px,21dvh,190px)] -rotate-[8deg] animate-[sellar_.22s_cubic-bezier(.23,1,.32,1)] motion-reduce:animate-none"
        : "size-[clamp(84px,14dvh,120px)]"} />
  );
}

// The card's 8 or 10 stamps, on a mandarina or a light background.
export function StampGrid({ earned, total, middleAt, symbol, onMandarina = false }: {
  earned: number; total: number; middleAt: number | null; symbol: SymbolName; onMandarina?: boolean;
}) {
  const cell = "size-[clamp(36px,6.2dvh,52px)]";
  return (
    <div role="img" aria-label={`${earned} de ${total} sellos`}
      className={`grid justify-center gap-x-3.5 gap-y-2.5 ${total === 8 ? "grid-cols-[repeat(4,auto)]" : "grid-cols-[repeat(5,auto)]"}`}>
      {Array.from({ length: total }, (_, i) => i + 1).map((n) => {
        if (n <= earned) {
          return <Stamp key={n} symbol={symbol} className={cell}
            fill={onMandarina ? "#16131F" : "#FF7A2F"} line={onMandarina ? "#FFF4E8" : "#16131F"} />;
        }
        const isReward = n === middleAt || n === total;
        return (
          <span key={n} className={`${cell} ${heading} flex items-center justify-center rounded-full text-lg font-bold ${
            isReward ? "border-3 border-tinta" : onMandarina ? "border-2 border-tinta" : "border-2 border-[#A08C7A]"}`}>
            {isReward ? n : ""}
          </span>
        );
      })}
    </div>
  );
}

const TONES = { mandarina: "bg-mandarina text-tinta", crema: "bg-crema text-tinta", tinta: "bg-tinta text-crema" };

// A full screen on top of the camera.
export function Screen({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return <div className={`absolute inset-0 z-10 flex flex-col overflow-y-auto ${TONES[tone]}`}>{children}</div>;
}

// The buttons at the bottom, always in sight and near the thumb.
export function Actions({ note, children }: { note?: ReactNode; children: ReactNode }) {
  return (
    <div className="sticky bottom-0 mt-auto flex flex-col gap-3 bg-inherit px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))]">
      {note && <p className="text-center text-[15px]">{note}</p>}
      {children}
    </div>
  );
}

const KINDS = {
  tinta: "h-[clamp(60px,8.5dvh,72px)] bg-tinta text-white",
  mandarina: "h-[clamp(60px,8.5dvh,72px)] bg-mandarina text-tinta",
  crema: "h-[clamp(60px,8.5dvh,72px)] bg-crema text-tinta",
  line: "h-14 border-2 border-tinta text-tinta",
};

export function Button({ kind = "tinta", icon, small = false, className = "", children, ...button }: {
  kind?: keyof typeof KINDS; icon?: IconName; small?: boolean;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...button}
      className={`${heading} flex w-full shrink-0 cursor-pointer items-center justify-center rounded-[20px] font-bold tracking-normal transition-transform duration-100 active:scale-[.98] disabled:opacity-60 ${KINDS[kind]} ${small ? "gap-2.5 text-[clamp(16px,4.6vw,18px)]" : kind === "line" ? "gap-3 text-lg" : "gap-3 text-[22px]"} ${className}`}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

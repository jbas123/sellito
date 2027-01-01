// Pieces shared by the scanner's screens. Sizes use dvh (the height of
// the phone's screen) so everything fits without scrolling on small phones.

import type { ReactNode } from "react";
import { heading, Icon, LogoMark, Stamp, type IconName } from "@/components/brand";
import type { SymbolName } from "@/lib/wallet/symbols";

export { heading, Icon, LogoMark, Stamp, type IconName };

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

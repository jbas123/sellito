// Sellito's own look: icons, logo and stamp. Shared by the scanner and
// the owner's panel.

import { useId } from "react";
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
  back: <path d="M15 5l-7 7 7 7" />,
  home: <path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />,
  people: <><circle cx="9" cy="7.5" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.2a6.5 6.5 0 0 1 3.5 5.8" /></>,
  send: <path d="M21 4L10.5 14.5M21 4l-6.5 17-4-6.5L4 10.5z" />,
  edit: <path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5l3.5 3.5" />,
  out: <path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9" />,
  link: <path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />,
  person: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></>,
  shop: <><path d="M4 10v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-9M3 9l2-5h14l2 5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z" /><path d="M10 20v-5h4v5" /></>,
  phone: <path d="M8 3h8a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 16 21H8a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 8 3zM11 17.8h2" />,
  gift: <path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C9 7 7.5 6 7.5 4.7S9 3 10 4s2 3 2 3zM12 7c3 0 4.5-1 4.5-2.3S15 3 14 4s-2 3-2 3z" />,
  key: <path d="M8.5 15.5a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 14l7.5 7.5M16.5 17.5l2-2M8.5 10.5h.01" />,
  adjust: <path d="M12 4v9M7.5 8.5h9M7.5 18.5h9" />,
  minus: <path d="M5 12h14" />,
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
export function LogoMark({ size, fill = "#FF7A2F" }: { size: number; fill?: string }) {
  const edge = useId(); // its own id: a page can have two logos
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden className="shrink-0">
      <defs><clipPath id={edge}><polygon points={SCALLOP} /></clipPath></defs>
      <polygon points={SCALLOP} fill={fill} />
      <path d="M52 14 H21 A5 5 0 0 0 21 24 H27 A5 5 0 0 1 27 34 H-4" clipPath={`url(#${edge})`}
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

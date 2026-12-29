// Pieces shared by the customer screens (signup, results, privacy).
// Colors come from CSS variables set by <ShopTheme>, so every shop's page
// uses its own colors: bg-(--brand), text-(--ink), etc.

import type { CSSProperties } from "react";
import type { PageShades } from "@/lib/wallet/colors";
import { SCALLOP, SYMBOLS, type SymbolName } from "@/lib/wallet/symbols";

export function ShopTheme({ shades, children }: { shades: PageShades; children: React.ReactNode }) {
  const vars = {
    "--brand": shades.brand,
    "--stamp": shades.stamp,
    "--on-brand": shades.onBrand,
    "--on-brand-soft": shades.onBrandSoft,
    "--empty-ring": shades.emptyRing,
    "--page": shades.pageBg,
    "--ink": shades.ink,
    "--muted": shades.muted,
    "--line": shades.border,
    "--soft": shades.soft,
    "--field": shades.field,
  } as CSSProperties;
  return (
    <div style={vars} className="flex min-h-dvh flex-1 flex-col bg-(--page) font-(family-name:--font-text) text-(--ink)">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">{children}</div>
    </div>
  );
}

export const headingFont = "font-(family-name:--font-heading)";

// An earned stamp: the scalloped edge in the stamp color, with the shop's
// symbol in the card color. Same drawing as on the wallet card.
export function StampMark({ symbol, size, strokeWidth = 2.6, label }: {
  symbol: SymbolName; size: number; strokeWidth?: number; label?: string;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className="shrink-0"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      <polygon points={SCALLOP} fill="var(--stamp)" />
      <g transform="translate(13,13.5) scale(0.92)" fill="none" stroke="var(--brand)"
        strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
        {SYMBOLS[symbol]}
      </g>
    </svg>
  );
}

export function ShopHeader({ name, symbol, big = false, children }: {
  name: string; symbol: SymbolName; big?: boolean; children?: React.ReactNode;
}) {
  return (
    <header className={`bg-(--brand) px-6 ${big ? "pt-6 pb-8" : "py-4.5"}`}>
      <div className="flex items-center gap-3">
        <StampMark symbol={symbol} size={big ? 48 : 40} />
        <p className={`${headingFont} font-bold text-(--on-brand) ${big ? "text-[21px]" : "text-[19px]"}`}>{name}</p>
      </div>
      {children}
    </header>
  );
}

// A row of the card's stamps (the small one in the signup header).
export function StampsRow({ total, earned, middleAt, symbol }: {
  total: number; earned: number; middleAt: number | null; symbol: SymbolName;
}) {
  return (
    <div className="flex items-center gap-1.5" aria-hidden>
      {Array.from({ length: total }, (_, i) => i + 1).map((n) =>
        n <= earned ? (
          <StampMark key={n} symbol={symbol} size={26} strokeWidth={3.2} />
        ) : (
          <span key={n} className={`size-5.5 rounded-full border-2 ${
            n === total ? "border-(--on-brand)" : n === middleAt ? "border-(--stamp)" : "border-(--empty-ring)"}`} />
        ),
      )}
    </div>
  );
}

// Google's official "Agregar a la Billetera de Google" button (es-419),
// unchanged, at its own size (55 px tall: Google asks for at least 48).
export function GoogleWalletButton({ href }: { href: string }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <a href={href} className="block p-2" target="_blank" rel="noopener">
        {/* eslint-disable-next-line @next/next/no-img-element -- Google's own SVG, shown as is */}
        <img src="/google-wallet/agregar-es419.svg" width={239} height={55} alt="Agregar a la Billetera de Google" />
      </a>
      <p className="text-sm text-(--muted)">¿No tenés Google Wallet? Te va a pedir instalarlo, es gratis.</p>
    </div>
  );
}

export function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-[18px] border-[1.5px] border-(--line) bg-white p-5 ${className}`}>{children}</section>;
}

export function IconCircle({ children, tone = "soft" }: { children: React.ReactNode; tone?: "soft" | "error" }) {
  return (
    <div className={`flex size-22 items-center justify-center rounded-full ${
      tone === "error" ? "bg-[#FBE4E1] text-[#8C1D15]" : "bg-(--soft) text-(--brand)"}`}>
      {children}
    </div>
  );
}

export function NotificationSteps() {
  const steps = [
    <>Abrí <strong>Ajustes</strong> en tu teléfono.</>,
    // On the phone the app's icon says just "Wallet".
    <>Entrá a <strong>Aplicaciones</strong> y después a <strong>Wallet</strong>.</>,
    <>Tocá <strong>Notificaciones</strong> y activalas.</>,
  ];
  return (
    <Panel className="flex flex-col gap-3.5">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-(--soft) text-(--brand)">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" />
          </svg>
        </div>
        <div>
          <h2 className={`${headingFont} text-lg font-bold`}>Activá las notificaciones</h2>
          <p className="mt-0.5 text-[15px] leading-snug text-(--muted)">para saber cuándo tu premio está listo.</p>
        </div>
      </div>
      <ol className="flex flex-col gap-2.5">
        {steps.map((step, i) => (
          <li key={i} className="flex items-center gap-3 text-[15px] leading-snug">
            <span className="flex size-6.5 shrink-0 items-center justify-center rounded-full bg-(--brand) text-[13px] font-bold text-(--on-brand)">{i + 1}</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

export function Footer() {
  return (
    <footer className="mt-auto px-6 pt-5 pb-7 text-center text-[13px] text-(--muted)">
      Tarjeta digital por <strong className={`${headingFont} text-(--ink)`}>Sellito</strong>
    </footer>
  );
}

export const primaryButton =
  `${headingFont} h-14 w-full rounded-2xl bg-(--brand) text-[19px] font-bold text-(--on-brand) disabled:opacity-70`;
export const secondaryButton =
  `${headingFont} flex h-14 w-full items-center justify-center rounded-2xl border-2 border-(--brand) text-lg font-bold text-(--brand)`;

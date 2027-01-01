import type { PanelPhone } from "@/lib/panel/data";

// "Android · Sucursal Palermo". A phone connected before we noted its
// kind says "Celular" until it's used again.
export const phoneName = (p: PanelPhone) => [p.name ?? "Celular", p.location].filter(Boolean).join(" · ");

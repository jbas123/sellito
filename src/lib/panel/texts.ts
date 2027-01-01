import { hourText, visitText } from "@/lib/dates";
import { nextRewardField } from "@/lib/rewards";
import type { AdjustReason, PanelCustomer, PanelEvent, PanelShop } from "./data";

// Short texts the panel shows about customers and movements.

export type EventLook = "stamp" | "welcome" | "redeem" | "undone" | "expire" | "adjust";

export function eventLook(e: PanelEvent): EventLook {
  if (e.undoneAt) return "undone";
  if (e.type === "stamp" && !e.staff) return "welcome";
  return e.type;
}

export const stampsText = (n: number) => (n === 1 ? "1 sello" : `${n} sellos`);

// "Sello 4", "De 4 a 6 sellos", "Canjeó Café gratis", "Sello 2, deshecho a las 10:16"
export function eventText(e: PanelEvent): string {
  const undone = e.undoneBy ? `, deshecho por ${e.undoneBy === "Vos" ? "vos" : e.undoneBy}`
    : e.undoneAt ? `, deshecho a las ${hourText(e.undoneAt)}` : "";
  if (e.type === "redeem") return e.undoneAt ? `Canje de ${e.reward}${undone}` : `Canjeó ${e.reward}`;
  if (e.type === "adjust") return `De ${e.stampsBefore} a ${stampsText(e.stampsAfter ?? 0)}`;
  if (e.type === "expire") return e.stampsBefore === 1 ? "Se venció su sello" : `Se vencieron sus ${e.stampsBefore} sellos`;
  if (!e.staff) return "Se sumó: sello de bienvenida";
  return (e.stampsBefore === null ? "Sello" : `Sello ${e.stampsBefore + 1}`) + undone;
}

// Why the owner adjusted the stamps (optional).
export const REASONS: Record<AdjustReason, string> = {
  staff_error: "Error de un empleado",
  paper_card: "Tarjeta de papel",
  claim: "Reclamo del cliente",
  other: "Otro",
};

export const eventStaff = (e: PanelEvent) => e.staff ?? "Automático";
// "Sofi", "Vos · Tarjeta de papel"
export const eventDetail = (e: PanelEvent) => eventStaff(e) + (e.reason ? ` · ${REASONS[e.reason]}` : "");

// The next reward, talking about the customer: "Medialuna gratis: le falta 1".
export function nextRewardText(program: PanelShop["program"], c: Pick<PanelCustomer, "stamps" | "middleRedeemed">) {
  const next = nextRewardField(program, c.stamps, c.middleRedeemed);
  const ready = !/^Te /.test(next.value);
  return { label: next.label, ready, value: ready ? "ya puede canjear" : next.value.replace(/^Te /, "le ") };
}

// One row of the customer list. Only what the row shows goes to the browser.
export type CustomerRow = { id: string; name: string; info: string; reward: string | null };

export function customerRow(program: PanelShop["program"], c: PanelCustomer): CustomerRow {
  const next = nextRewardText(program, c);
  return {
    id: c.id,
    name: c.name,
    info: `${c.stamps} de ${program.stamps_required} sellos · ${
      c.lastVisit ? `vino ${visitText(c.lastVisit)}` : `se sumó ${visitText(c.createdAt)}`}`,
    reward: next.ready ? next.label : null,
  };
}

export const firstName = (name: string) => name.split(" ")[0];

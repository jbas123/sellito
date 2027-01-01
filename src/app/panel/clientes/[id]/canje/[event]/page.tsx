import { redirect } from "next/navigation";
import { Icon, Stamp, heading } from "@/components/brand";
import { momentText } from "@/lib/dates";
import { loadEvents, type PanelEvent } from "@/lib/panel/data";
import { eventStaff, firstName } from "@/lib/panel/texts";
import { NeedCode } from "../../../../need-code";
import { card, Subtitle } from "../../../../ui";
import { WindowPage } from "../../window-page";
import { UndoForm } from "./undo-form";

// Undoes a redeem after the scanner's 5 minutes. Only the last one of the
// card, and up to 7 days later (the database decides: canUndo).
export default function UndoRedeemPage({ params }: PageProps<"/panel/clientes/[id]/canje/[event]">) {
  return (
    <WindowPage params={params}>
      {async ({ shop, customer: c, back }) => {
        const { event: eventId } = await params;
        const events = await loadEvents({ customerId: c.id, kind: "reward", limit: 20 });
        const e = events.find((x) => x.id === eventId && x.canUndo);
        if (!e) redirect(`${back}?aviso=tarde`);
        return (
          <NeedCode path={`${back}/canje/${e.id}`} back={back} name={c.name}>
            <UndoForm customerId={c.id} eventId={e.id} name={c.name} back={back}>
              <section className={`${card} flex items-center gap-3.5 px-4.5 py-4`}>
                <Stamp fill="#16131F" line="#FFF4E8" icon="check" className="size-11.5" />
                <div className="min-w-0">
                  <strong className={`${heading} block text-xl leading-tight`}>{e.reward}</strong>
                  <span className="text-base text-gris-tinta">{momentText(e.at)} · {eventStaff(e)}</span>
                </div>
              </section>
              <section className={`${card} px-4.5 py-4`}>
                <Subtitle>Qué cambia</Subtitle>
                <ul className="mt-3 flex flex-col gap-3 leading-snug">
                  {[whatHappens(e, firstName(c.name), shop.program), "Deja de contar en los premios de la semana", "En el historial queda como “deshecho por vos”"].map((text) => (
                    <li key={text} className="flex gap-3"><Icon name="check" size={22} /><span>{text}</span></li>
                  ))}
                </ul>
              </section>
            </UndoForm>
          </NeedCode>
        );
      }}
    </WindowPage>
  );
}

function whatHappens(e: PanelEvent, name: string, program: { stamps_required: number; reward_name: string; middle_reward_name: string | null }) {
  if (e.rewardKind === "birthday") return `${name} puede volver a usar su regalo, si todavía está en fecha. Sus sellos no cambian`;
  if (e.rewardKind === "middle") return `${name} puede volver a canjear ${program.middle_reward_name ?? "su premio"}. Sus sellos no cambian`;
  return `La tarjeta de ${name} vuelve a ${e.stampsBefore} de ${program.stamps_required}, con ${program.reward_name} para canjear`;
}

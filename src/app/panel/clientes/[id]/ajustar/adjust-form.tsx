"use client";

import { useActionState, useState } from "react";
import { heading, Icon, Stamp } from "@/components/brand";
import type { FormState } from "@/lib/panel/actions";
import type { AdjustReason, PanelShop } from "@/lib/panel/data";
import { firstName, nextRewardText, REASONS, stampsText } from "@/lib/panel/texts";
import { OwnerCodeField } from "../../../fields";
import { buttonClass, card } from "../../../ui";
import { Problem, Window } from "../../../windows";
import { adjustStamps } from "../../actions";
import { CardStamps } from "../card-stamps";

// Two steps: how many stamps (and why), and then the owner's code.
export function AdjustForm({ id, name, back, had, middleRedeemed, look }: {
  id: string; name: string; back: string; had: number; middleRedeemed: boolean;
  look: Pick<PanelShop, "brand_color" | "stamp_color" | "card_symbol" | "program">;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(adjustStamps.bind(null, id), {});
  const [stamps, setStamps] = useState(had);
  const [reason, setReason] = useState<AdjustReason | null>(null);
  const [confirming, setConfirming] = useState(false);

  const total = look.program.stamps_required;
  const change = stamps - had;
  const next = nextRewardText(look.program, { stamps, middleRedeemed });

  if (confirming) {
    return (
      <Window title="Poné tu código" back={back} name="Ajustar sellos" onBack={() => setConfirming(false)} buttons={
        <>
          {state.errors?.form && <Problem>{state.errors.form}</Problem>}
          <button type="submit" form="adjust" disabled={pending} className={buttonClass("tinta")}>
            <Icon name="check" size={22} />{pending ? "Ajustando…" : "Confirmar ajuste"}
          </button>
        </>
      }>
        <section className={`${card} flex items-center gap-3.5 px-4.5 py-4`}>
          <Stamp fill="#4A4458" line="#FFF4E8" icon="adjust" className="size-11.5" />
          <div className="min-w-0">
            <strong className={`${heading} block text-xl leading-tight break-words`}>{firstName(name)} pasa de {had} a {stampsText(stamps)}</strong>
            <span className="text-base text-gris-tinta">{reason ? REASONS[reason] : "Sin motivo"}</span>
          </div>
        </section>
        <form id="adjust" action={action} className="flex flex-col gap-4">
          <input type="hidden" name="from" value={had} />
          <input type="hidden" name="to" value={stamps} />
          <input type="hidden" name="reason" value={reason ?? ""} />
          <OwnerCodeField error={state.errors?.code} />
        </form>
        <p className="text-gris-tinta">
          {change > 0 ? "Su tarjeta se actualiza sola y le llega un aviso al celular." : "Su tarjeta se actualiza sola, sin ningún aviso."}
        </p>
      </Window>
    );
  }

  const round = "flex size-17 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-tinta transition-transform active:scale-95 disabled:cursor-default disabled:opacity-35";
  return (
    <Window title="Ajustar sellos" back={back} name={name} buttons={
      <button type="button" disabled={change === 0} onClick={() => setConfirming(true)} className={buttonClass("tinta")}>Seguir</button>
    }>
      <section aria-label="Tarjeta" className="rounded-3xl p-4" style={{ background: look.brand_color, color: "#fff" }}>
        <CardStamps look={look} stamps={stamps} inWindow />
      </section>
      <div className="flex items-center justify-between gap-3">
        <button type="button" aria-label="Sacar un sello" disabled={stamps === 0} onClick={() => setStamps(stamps - 1)} className={round}><Icon name="minus" size={30} /></button>
        <p aria-live="polite" className="text-center">
          <strong className={`${heading} block text-[76px] leading-[.9] font-extrabold`}>{stamps}</strong>
          <span className="mt-1.5 block font-bold">de {total} sellos</span>
        </p>
        <button type="button" aria-label="Sumar un sello" disabled={stamps === total} onClick={() => setStamps(stamps + 1)} className={`${round} bg-tinta text-crema`}><Icon name="plus" size={30} /></button>
      </div>
      <p className="text-center">
        <strong>{change === 0 ? `Ahora tiene ${stampsText(had)}.` : `Tenía ${had}. Le ${change > 0 ? "sumás" : "sacás"} ${Math.abs(change)}.`}</strong>{" "}
        {next.label}: {next.value}.
      </p>
      <fieldset>
        <legend className="mb-2 text-base font-bold">¿Por qué? <span className="font-normal text-gris-tinta">(opcional)</span></legend>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(REASONS) as AdjustReason[]).map((key) => (
            <button key={key} type="button" aria-pressed={reason === key} onClick={() => setReason(reason === key ? null : key)}
              className={`h-12 cursor-pointer rounded-[14px] border-2 border-tinta px-3.5 text-base font-bold ${reason === key ? "bg-tinta text-crema" : ""}`}>
              {REASONS[key]}
            </button>
          ))}
        </div>
      </fieldset>
    </Window>
  );
}

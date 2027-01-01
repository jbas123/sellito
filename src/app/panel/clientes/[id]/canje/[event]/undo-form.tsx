"use client";

import { useActionState, type ReactNode } from "react";
import { Icon } from "@/components/brand";
import type { FormState } from "@/lib/panel/actions";
import { OwnerCodeField } from "../../../../fields";
import { buttonClass, ButtonLink } from "../../../../ui";
import { Problem, Window } from "../../../../windows";
import { undoRedeem } from "../../../actions";

export function UndoForm({ customerId, eventId, name, back, children }: {
  customerId: string; eventId: string; name: string; back: string; children: ReactNode;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(undoRedeem.bind(null, customerId, eventId), {});
  return (
    <Window title="¿Deshacer este canje?" back={back} name={name} buttons={
      <>
        {state.errors?.form && <Problem>{state.errors.form}</Problem>}
        <ButtonLink href={back} kind="line">No, volver</ButtonLink>
        <button type="submit" form="undo" disabled={pending} className={buttonClass("tinta")}>
          <Icon name="undo" size={22} />{pending ? "Deshaciendo…" : "Deshacer canje"}
        </button>
      </>
    }>
      {children}
      <form id="undo" action={action}><OwnerCodeField error={state.errors?.code} /></form>
    </Window>
  );
}

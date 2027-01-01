"use client";

import { useActionState, useState, type ReactNode } from "react";
import type { FormState } from "@/lib/panel/actions";
import { Field, inputClass, NumbersField, OwnerCodeField } from "../../fields";
import { buttonClass, ButtonLink } from "../../ui";
import { Problem, Window } from "../../windows";

// Add an employee, edit the name, change the PIN or turn them on again:
// the same form, with the boxes each one needs.
export function StaffForm({ title, back, name, button, action, boxes, savedName = "", children }: {
  title: string; back: string; name: string; button: string;
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  boxes: ("name" | "pin" | "code")[]; savedName?: string; children?: ReactNode;
}) {
  const [state, run, pending] = useActionState<FormState, FormData>(action, {});
  // The PIN stays in this page after an error: our server never sends it back.
  const [pin, setPin] = useState("");
  const errors = state.errors ?? {};
  const values = state.values ?? { name: savedName };
  return (
    <Window title={title} back={back} name={name} buttons={
      <>
        {errors.form && <Problem>{errors.form}</Problem>}
        <ButtonLink href={back} kind="line">Cancelar</ButtonLink>
        <button type="submit" form="staff" disabled={pending} className={buttonClass("tinta")}>{pending ? "Un momento…" : button}</button>
      </>
    }>
      {/* key: after an error, the boxes keep what the owner typed. */}
      <form id="staff" key={JSON.stringify(values)} action={run} noValidate className="flex flex-col gap-5">
        {boxes.includes("name") && (
          <Field id="name" label="Nombre" error={errors.name} help="Así aparece en el escáner y en el historial.">
            <input id="name" name="name" defaultValue={values.name} maxLength={30} autoComplete="off" autoCapitalize="words" aria-invalid={!!errors.name}
              className={inputClass(errors.name)} />
          </Field>
        )}
        {boxes.includes("pin") && (
          <NumbersField id="pin" label="PIN de 4 números" value={pin} onChange={setPin} error={errors.pin}
            help="Decíselo solo a esa persona. Después no se puede volver a ver." />
        )}
        {boxes.includes("code") && <OwnerCodeField error={errors.code} />}
      </form>
      {children}
    </Window>
  );
}

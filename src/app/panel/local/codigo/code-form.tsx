"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/panel/actions";
import { Field, inputClass, NumbersField } from "../../fields";
import { buttonClass } from "../../ui";
import { Problem, Window } from "../../windows";
import { saveOwnerCode } from "../actions";

export function CodeForm({ hasCode, next, back, name }: { hasCode: boolean; next: string; back: string; name: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveOwnerCode.bind(null, next), {});
  const errors = state.errors ?? {};
  return (
    <Window title={hasCode ? "Cambiá tu código" : "Elegí tu código"} back={back} name={name} buttons={
      <>
        {errors.form && <Problem>{errors.form}</Problem>}
        <button type="submit" form="owner-code" disabled={pending} className={buttonClass("tinta")}>{pending ? "Guardando…" : "Guardar código"}</button>
      </>
    }>
      <p className="text-lg">
        Son 4 números que solo sabés vos. Te los pedimos para ajustar sellos, deshacer canjes y cambiar quién usa el escáner, por si
        el panel queda abierto en el mostrador.
      </p>
      <form id="owner-code" action={action} noValidate className="flex flex-col gap-5">
        <NumbersField id="code" label="Código nuevo" error={errors.code} />
        <Field id="account_password" label="Tu contraseña de Sellito" error={errors.password} help="La misma con la que entrás. Así nadie más lo puede elegir ni cambiar.">
          {/* "new-password": so the browser doesn't fill it in by itself. */}
          <input id="account_password" name="account_password" type="password" autoComplete="new-password" aria-invalid={!!errors.password}
            className={inputClass(errors.password)} />
        </Field>
      </form>
    </Window>
  );
}

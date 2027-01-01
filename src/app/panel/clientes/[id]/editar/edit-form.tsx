"use client";

import { useActionState, type ReactNode } from "react";
import { buttonClass, ButtonLink, small } from "../../../ui";
import { updateCustomer, type EditState, type EditValues } from "../../actions";
import { Problem, Window } from "../windows";

export function EditForm({ id, name, back, saved }: { id: string; name: string; back: string; saved: EditValues }) {
  const [state, action, pending] = useActionState<EditState, FormData>(updateCustomer.bind(null, id), {});
  const values = state.values ?? saved;
  const errors = state.errors ?? {};
  const input = (error?: string) =>
    `h-13.5 w-full min-w-0 rounded-2xl border-2 bg-white px-4 text-lg font-medium ${error ? "border-[#B3261E]" : "border-tinta"}`;

  return (
    <Window title="Editar datos" back={back} name={name} buttons={
      <>
        {errors.form && <Problem>{errors.form}</Problem>}
        <ButtonLink href={back} kind="line">Cancelar</ButtonLink>
        <button type="submit" form="edit" disabled={pending} className={buttonClass("tinta")}>{pending ? "Guardando…" : "Guardar cambios"}</button>
      </>
    }>
      {/* key: after an error, the boxes keep what the owner typed. */}
      <form id="edit" key={JSON.stringify(values)} action={action} noValidate className="flex flex-col gap-4">
        <Field id="name" label="Nombre" error={errors.name}>
          <input id="name" name="name" defaultValue={values.name} maxLength={80} autoComplete="off" className={input(errors.name)} />
        </Field>
        <Field id="phone" label="WhatsApp" error={errors.phone}>
          <input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={values.phone} autoComplete="off" className={input(errors.phone)} />
        </Field>
        <fieldset>
          <legend className="mb-1 text-base font-bold lg:text-[17px]">Fecha de nacimiento</legend>
          <div className="flex gap-2.5">
            {([["day", "Día", 2], ["month", "Mes", 2], ["year", "Año", 4]] as const).map(([key, label, length]) => (
              <label key={key} className={`min-w-0 flex-1 text-gris-tinta ${small}`}>
                {label}
                <input name={key} inputMode="numeric" maxLength={length} defaultValue={values[key]} autoComplete="off" className={`mt-1 text-tinta ${input(errors.birth)}`} />
              </label>
            ))}
          </div>
          <Help error={errors.birth}>Con el WhatsApp y esta fecha recupera su tarjeta. Tienen que estar bien.</Help>
        </fieldset>
        <Field id="email" label="Email (opcional)" error={errors.email}>
          <input id="email" name="email" type="email" defaultValue={values.email} autoComplete="off" autoCapitalize="none" className={input(errors.email)} />
        </Field>
      </form>
    </Window>
  );
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-base font-bold lg:text-[17px]">{label}</label>
      {children}
      <Help error={error} />
    </div>
  );
}

function Help({ error, children }: { error?: string; children?: ReactNode }) {
  if (error) return <p role="alert" className={`mt-1.5 font-medium text-[#B3261E] ${small}`}>{error}</p>;
  return children ? <p className={`mt-1.5 text-gris-tinta ${small}`}>{children}</p> : null;
}

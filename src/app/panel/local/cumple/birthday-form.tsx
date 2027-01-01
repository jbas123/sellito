"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/lib/panel/actions";
import { BIRTHDAY_NAME_MAX_LENGTH, birthdayText } from "@/lib/rewards";
import { Field, inputClass } from "../../fields";
import { buttonClass, small } from "../../ui";
import { Problem } from "../../windows";
import { saveBirthday } from "../actions";

const MODES = [
  { id: "product", name: "Un producto", detail: "Le decís qué se lleva." },
  { id: "surprise", name: "Una sorpresa", detail: "No se lo contás. Lo elegís cuando viene." },
  { id: "none", name: "Sin regalo", detail: "Ni se lo prometés ni aparece en el escáner." },
];

export function BirthdayForm({ saved, color }: { saved: { mode: string; product: string }; color: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveBirthday, {});
  const [mode, setMode] = useState(saved.mode);
  const [product, setProduct] = useState(saved.product);
  const errors = state.errors ?? {};
  // The problem goes away when they start typing.
  const productError = product.trim() === (state.values?.product ?? "") ? errors.product : undefined;
  const text = birthdayText({ birthday_surprise: mode === "surprise", birthday_reward_name: mode === "product" ? product.trim() || "…" : null });

  return (
    <form action={action} className="flex flex-1 flex-col gap-4.5">
      <fieldset className="flex flex-col gap-2.5">
        <legend className="sr-only">Qué regalás</legend>
        {MODES.map((m) => (
          <label key={m.id} className={`flex min-h-18.5 cursor-pointer items-center gap-3.5 rounded-3xl bg-white px-4 py-3 has-focus-visible:outline-3 has-focus-visible:outline-mandarina ${
            mode === m.id ? "border-3 border-tinta" : "m-px border-2 border-[#D3C5B6]"}`}>
            <input type="radio" name="mode" value={m.id} checked={mode === m.id} onChange={() => setMode(m.id)} className="sr-only" />
            <span aria-hidden className={`size-6.5 shrink-0 rounded-full bg-white ${mode === m.id ? "border-7 border-mandarina" : "border-2 border-[#8C7D70]"}`} />
            <span>
              <strong className="block text-lg leading-tight">{m.name}</strong>
              <span className={`mt-0.5 block text-gris-tinta ${small}`}>{m.detail}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {mode === "product" && (
        <Field id="product" label="¿Qué se lleva?" error={productError} help={`Hasta ${BIRTHDAY_NAME_MAX_LENGTH} letras. Ej: una medialuna`}>
          <input id="product" name="product" value={product} onChange={(e) => setProduct(e.target.value)} maxLength={BIRTHDAY_NAME_MAX_LENGTH}
            autoComplete="off" aria-invalid={!!productError} className={inputClass(productError)} />
        </Field>
      )}
      {text && (
        <>
          <section className="rounded-3xl px-4.5 py-4 text-white" style={{ background: color }}>
            <p className={`opacity-85 ${small}`}>Así lo lee tu cliente</p>
            <p className="mt-1 text-[19px] leading-snug font-bold break-words">{text}</p>
          </section>
          <p className="text-gris-tinta">
            Lo puede usar una vez por año, desde el día de su cumple y por 7 días. El escáner le avisa al empleado. Quien se anota en
            esos días lo recibe el año que viene.
          </p>
        </>
      )}
      {errors.form && <Problem>{errors.form}</Problem>}
      <button type="submit" disabled={pending} className={`${buttonClass("tinta")} mt-auto lg:mt-0 lg:w-auto lg:self-start lg:px-10`}>{pending ? "Guardando…" : "Guardar"}</button>
    </form>
  );
}

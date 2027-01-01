"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { heading } from "@/components/brand";
import { small } from "./ui";

// The boxes of the panel's forms.

export const inputClass = (error?: string) =>
  `h-13.5 w-full min-w-0 rounded-2xl border-2 bg-white px-4 text-lg font-medium ${error ? "border-[#B3261E]" : "border-tinta"}`;

export function Help({ id, error, children }: { id?: string; error?: string; children?: ReactNode }) {
  if (error) return <p id={id} role="alert" className={`mt-1.5 font-medium text-[#B3261E] ${small}`}>{error}</p>;
  return children ? <p id={id} className={`mt-1.5 text-gris-tinta ${small}`}>{children}</p> : null;
}

export function Field({ id, label, error, help, children }: {
  id: string; label: string; error?: string; help?: ReactNode; children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-base font-bold lg:text-[17px]">{label}</label>
      {children}
      <Help id={`${id}-help`} error={error}>{help}</Help>
    </div>
  );
}

// A box for 4 big numbers: a PIN, or the owner's code ("hidden": shows
// dots). The code isn't a "password" box on purpose: the browser would
// offer to save it and then fill it in by itself for anyone.
export function NumbersField({ id, label, value, onChange, error, help, hidden = false }: {
  id: string; label: string; value?: string; onChange?: (value: string) => void; error?: string; help?: ReactNode; hidden?: boolean;
}) {
  return (
    <Field id={id} label={label} error={error} help={help}>
      <input id={id} name={id} type="text" inputMode="numeric" maxLength={4} autoComplete="off" value={value}
        onChange={onChange && ((e) => onChange(e.target.value))} data-1p-ignore data-lpignore="true"
        aria-invalid={!!error} aria-describedby={`${id}-help`}
        className={`${heading} h-17 w-full rounded-2xl border-2 bg-white text-center text-[32px] font-bold tracking-[.35em]! ${
          hidden ? "[-webkit-text-security:disc]" : ""} ${error ? "border-[#B3261E]" : "border-tinta"}`} />
    </Field>
  );
}

// "Tu código de 4 números", and the way out if they forgot it.
export function OwnerCodeField({ error }: { error?: string }) {
  const here = usePathname();
  return (
    <div>
      <NumbersField id="code" label="Tu código de 4 números" hidden error={error} />
      <Link href={`/panel/local/codigo?volver=${encodeURIComponent(here)}`}
        className="mt-2 flex min-h-11 w-fit items-center text-base font-bold underline underline-offset-3">
        ¿Te lo olvidaste? Elegí uno nuevo
      </Link>
    </div>
  );
}

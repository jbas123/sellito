"use client";

import { useActionState, useState } from "react";
import { connectPhone, type ConnectState } from "./actions";
import { Button, heading, LogoMark } from "./ui";

// First time on the shop's phone: the owner logs in, once.
export function ConnectView() {
  const [state, action, pending] = useActionState<ConnectState, FormData>(connectPhone, {});
  const [show, setShow] = useState(false);
  const input = "h-14 w-full rounded-2xl border-2 border-[#A08C7A] bg-white px-4 text-lg font-medium text-tinta";

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <div className="px-6 pt-[6dvh] pb-6">
        <LogoMark size={88} />
        <h1 className={`${heading} mt-5 text-[40px] leading-none font-extrabold`}>Conectá este celular</h1>
        <p className="mt-2.5 text-lg leading-snug text-[#E4DBE0]">
          El dueño ingresa una sola vez. Después, cada empleado entra con su nombre y su PIN.
        </p>
      </div>
      <form action={action} className="mt-auto flex flex-col gap-4 rounded-t-[28px] bg-crema px-5 pt-6 pb-7 text-tinta">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="font-bold">Email del dueño</label>
          <input id="email" name="email" type="email" autoComplete="off" autoCapitalize="none" required
            defaultValue={state.email} className={input} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="font-bold">Contraseña</label>
          <div className="relative">
            {/* "off": the shop's phone shouldn't offer to remember the owner's password. */}
            <input id="password" name="password" type={show ? "text" : "password"} autoComplete="off" required
              className={`${input} pr-24`} />
            <button type="button" onClick={() => setShow(!show)}
              className="absolute top-1 right-1 h-12 cursor-pointer px-3.5 text-[15px] font-bold underline">
              {show ? "Ocultar" : "Mostrar"}
            </button>
          </div>
        </div>
        {state.error && (
          <p role="alert" className="rounded-2xl bg-[#FBE4E1] px-3.5 py-3 leading-snug font-medium text-[#8C1D15]">{state.error}</p>
        )}
        <Button type="submit" kind="mandarina" disabled={pending}>{pending ? "Conectando…" : "Conectar"}</Button>
      </form>
    </div>
  );
}

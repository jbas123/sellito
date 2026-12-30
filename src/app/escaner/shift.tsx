"use client";

import { useState } from "react";
import type { ScannerContext } from "@/lib/scanner/types";
import { Actions, Button, heading, Icon, LogoMark, Screen } from "./ui";

// Start of the shift: which branch (only the first time, and only if the
// shop has several), who you are, and your PIN.

const row = "flex min-h-[72px] w-full cursor-pointer items-center gap-4 rounded-[20px] bg-white px-5 text-left text-[22px] font-bold active:scale-[.99]";

export function LocationView({ locations, busy, onPick }: {
  locations: ScannerContext["locations"]; busy: boolean; onPick: (id: string) => void;
}) {
  return (
    <Screen tone="crema">
      <main className="px-5 pt-[5dvh] pb-6">
        <h1 className={`${heading} text-[34px] leading-[1.05] font-extrabold`}>¿En qué sucursal está este celular?</h1>
        <div className="mt-6 flex flex-col gap-2.5">
          {locations.map((l) => (
            <button key={l.id} type="button" disabled={busy} onClick={() => onPick(l.id)} className={row}>
              <span className="flex-1">{l.name}</span><Icon name="next" />
            </button>
          ))}
        </div>
      </main>
    </Screen>
  );
}

export function WhoView({ shopName, staff, current, notice, busy, onPick, onStay, onEnd }: {
  shopName: string;
  staff: ScannerContext["staff"];
  current: { id: string; name: string } | null;
  notice: string | null;
  busy: boolean;
  onPick: (person: { id: string; name: string }) => void;
  onStay: () => void;
  onEnd: () => void;
}) {
  const others = staff.filter((s) => s.id !== current?.id);
  return (
    <Screen tone="crema">
      <main className="px-5 pt-[4dvh] pb-4">
        <div className="flex items-center gap-3"><LogoMark size={36} /><p className={`${heading} text-lg font-bold`}>{shopName}</p></div>
        <h1 className={`${heading} mt-6 text-[38px] leading-[1.05] font-extrabold`}>{current ? "Cambiar de empleado" : "¿Quién sos?"}</h1>
        <p className="mt-2 text-lg leading-snug text-gris-tinta">
          {notice ?? (current ? `Ahora está ${current.name}.` : "Elegí tu nombre para empezar el turno.")}
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          {others.map((s) => (
            <button key={s.id} type="button" onClick={() => onPick(s)} className={row}>
              <span className="min-w-0 flex-1 truncate">{s.name}</span><Icon name="next" />
            </button>
          ))}
          {staff.length === 0 && (
            <p className="rounded-[20px] bg-white p-5 text-lg leading-snug">Todavía no hay empleados con PIN en este local. Los carga el dueño.</p>
          )}
        </div>
      </main>
      {current && (
        <Actions>
          <Button kind="line" disabled={busy} onClick={onEnd}>Terminar el turno de {current.name}</Button>
          <Button icon="camera" onClick={onStay}>Volver a la cámara</Button>
        </Actions>
      )}
    </Screen>
  );
}

export function PinView({ name, error, busy, onPin, onBack }: {
  name: string; error: string | null; busy: boolean; onPin: (pin: string) => Promise<void>; onBack: () => void;
}) {
  const [pin, setPin] = useState("");

  async function press(digit: string) {
    if (busy || pin.length === 4) return;
    const next = pin + digit;
    setPin(next);
    if (next.length < 4) return;
    await onPin(next);
    setPin(""); // wrong PIN: start again
  }

  const key = `${heading} flex h-[clamp(56px,9.5dvh,80px)] cursor-pointer items-center justify-center rounded-[20px] text-[30px] font-bold active:scale-[.97]`;
  return (
    <Screen tone="crema">
      <main className="px-5 pt-[6dvh] text-center">
        <h1 className={`${heading} text-[38px] leading-[1.05] font-extrabold break-words`}>Hola, {name}</h1>
        <p className="mt-2 text-lg text-gris-tinta">Poné tu PIN de 4 números</p>
        <div role="img" aria-label={`${pin.length} de 4 números`} className="mt-7 flex justify-center gap-5">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`size-6 rounded-full border-3 border-tinta ${i < pin.length ? "bg-tinta" : ""}`} />
          ))}
        </div>
        <p role="alert" className="mt-5 min-h-12 text-lg leading-snug font-bold text-[#8C1D15]">{error}</p>
      </main>
      <div className="mt-auto grid grid-cols-3 gap-2.5 px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))]">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} type="button" onClick={() => press(d)} className={`${key} bg-white`}>{d}</button>
        ))}
        <button type="button" onClick={onBack} className={`${key} text-lg!`}>Volver</button>
        <button type="button" onClick={() => press("0")} className={`${key} bg-white`}>0</button>
        <button type="button" onClick={() => setPin(pin.slice(0, -1))} className={`${key} text-lg!`}>Borrar</button>
      </div>
    </Screen>
  );
}

"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { ScannerCard, ScannerResponse } from "@/lib/scanner/types";
import { pendingName } from "./results";
import { Actions, Button, heading, Icon, Screen } from "./ui";

// Find a customer who doesn't have the card at hand.
export function SearchView({ search, onPick, onBack }: {
  search: (query: string) => Promise<ScannerResponse | null>; // null = no internet
  onPick: (card: ScannerCard) => void;
  onBack: () => void;
}) {
  const [query, setQuery] = useState("");
  // The answer, and which text it answers (to ignore late answers).
  const [found, setFound] = useState<{ query: string; people: ScannerCard[] | null } | null>(null);
  const run = useEffectEvent(search);

  const text = query.trim();
  useEffect(() => {
    if (text.length < 2) return;
    let old = false;
    // Wait until they stop typing for a moment.
    const timer = setTimeout(async () => {
      const r = await run(text);
      if (!old) setFound({ query: text, people: r?.status === "ok" ? (r.people ?? []) : null });
    }, 250);
    return () => { old = true; clearTimeout(timer); };
  }, [text]);

  const result = text.length >= 2 ? found : null;
  const nobody = result?.query === text && result.people?.length === 0;

  return (
    <Screen tone="crema">
      <main className="px-5 pt-[3dvh] pb-4">
        <h1 className={`${heading} mb-4 text-[32px] leading-[1.05] font-extrabold`}>Buscar cliente</h1>
        <label htmlFor="search" className="mb-2 block font-bold">Nombre o últimos 4 números del WhatsApp</label>
        <div className="relative">
          <span className="absolute top-[18px] left-4"><Icon name="search" /></span>
          <input id="search" type="text" autoFocus autoComplete="off" autoCorrect="off" enterKeyHint="search"
            value={query} onChange={(e) => setQuery(e.target.value)}
            className="h-15 w-full rounded-[18px] border-[2.5px] border-tinta bg-white pr-4 pl-13 text-xl font-medium" />
        </div>
        <div aria-live="polite" className="mt-4 flex flex-col gap-2.5">
          {result?.people?.map((c) => (
            <button key={c.customerId} type="button" onClick={() => onPick(c)}
              className="flex min-h-20 w-full cursor-pointer items-center gap-3 rounded-[20px] bg-white py-3 pr-3.5 pl-4.5 text-left active:scale-[.99]">
              <span className="min-w-0 flex-1">
                <span className="block text-xl leading-tight font-bold break-words">{c.name}</span>
                <span className="mt-0.5 block text-gris-tinta">
                  ···· {c.phoneEnd} · {c.pending ? `${pendingName(c)} listo` : c.blockedToday ? "Ya sumó hoy" : `${c.stamps} de ${c.required} sellos`}
                </span>
              </span>
              <Icon name="next" />
            </button>
          ))}
          {nobody && (
            <div className="rounded-[20px] bg-white p-5">
              <p className="text-xl leading-snug font-bold">No encontramos a nadie con ese dato</p>
              <p className="mt-1.5 text-[17px] leading-snug text-gris-tinta">Si todavía no tiene tarjeta, que escanee el cartel del mostrador y se anote. Tarda un minuto.</p>
            </div>
          )}
          {result?.people === null && (
            <p role="alert" className="rounded-[20px] bg-white p-5 text-lg leading-snug font-bold">No pudimos buscar. Fijate si hay internet y escribí de nuevo.</p>
          )}
        </div>
      </main>
      <Actions><Button icon="camera" onClick={onBack}>Volver a la cámara</Button></Actions>
    </Screen>
  );
}

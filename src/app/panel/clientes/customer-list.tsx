"use client";

import Link from "next/link";
import { useSelectedLayoutSegments } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/brand";
import type { CustomerRow } from "@/lib/panel/texts";
import { buttonClass, Empty, Loading, small, Title } from "../ui";
import { searchCustomers } from "./actions";

export type CustomerRows = { total: number; rows: CustomerRow[] };

// While the list loads. On the phone, an open customer has its own
// "Cargando…", so this one hides, like the list does.
export function ListLoading() {
  const open = useSelectedLayoutSegments().some((s) => !s.startsWith("__"));
  return <div className={open ? "max-lg:hidden" : ""}><Loading /></div>;
}

// The list and its search. What the owner types is sent in the body of a
// request, never in the address, so names don't end up in any log.
export function CustomerList({ initial, step }: { initial: CustomerRows; step: number }) {
  const segments = useSelectedLayoutSegments().filter((s) => !s.startsWith("__"));
  const openId = segments[0] as string | undefined;

  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(step);
  // The answer, and what it answers (to ignore late ones). null = it failed.
  const [found, setFound] = useState<{ query: string; result: CustomerRows | null } | null>(null);

  const text = query.trim();
  const asks = text !== "" || limit > step;
  useEffect(() => {
    if (!asks) return;
    let old = false;
    // Wait until they stop typing for a moment.
    const timer = setTimeout(async () => {
      const result = await searchCustomers(text, limit).catch(() => null);
      if (!old) setFound({ query: text, result });
    }, 250);
    return () => { old = true; clearTimeout(timer); };
    // "initial" changes when a customer was edited or deleted: ask again.
  }, [asks, text, limit, initial]);

  const failed = asks && found?.query === text && found.result === null;
  const shown = (asks && found?.result) || initial;
  const count = !text ? "Primero, los que vinieron últimos" : found?.query !== text ? "Buscando…"
    : shown.total === 1 ? "1 resultado" : `${shown.total} resultados`;

  return (
    <div inert={segments.length > 1}
      className={`flex-col gap-4.5 px-5 pt-5 pb-7 lg:sticky lg:top-9 lg:flex lg:max-h-[calc(100dvh-72px)] lg:gap-4 lg:p-0 ${openId ? "hidden" : "flex"}`}>
      <div className="flex items-baseline justify-between gap-3 lg:justify-start">
        <Title>Clientes</Title>
        <span className="text-gris-tinta">{initial.total} en total</span>
      </div>
      <div>
        <label htmlFor="q" className="mb-1.5 block text-base font-bold lg:text-[17px]">Nombre, WhatsApp o email</label>
        <div className="relative">
          <span className="pointer-events-none absolute top-4 left-4"><Icon name="search" /></span>
          <input id="q" type="text" autoComplete="off" autoCorrect="off" enterKeyHint="search" maxLength={80}
            value={query} onChange={(e) => { setQuery(e.target.value); setLimit(step); }}
            className="h-14 w-full rounded-[18px] border-[2.5px] border-tinta bg-white pr-3.5 pl-12.5 text-lg font-medium" />
        </div>
      </div>
      <p aria-live="polite" className={`text-gris-tinta ${small}`}>{count}</p>
      {failed ? <Empty title="No pudimos buscar">Fijate si hay internet y escribí de nuevo.</Empty>
        : shown.rows.length === 0 ? (
          text ? <Empty title="No hay nadie con ese dato">Probá con el apellido o con los últimos 4 números del WhatsApp.</Empty>
            : <Empty title="Todavía no hay clientes">Cuando alguien escanee el QR del mostrador y se anote, lo vas a ver acá.</Empty>
        ) : (
          <div className="-m-1 flex flex-col gap-2.5 p-1 lg:min-h-0 lg:gap-2 lg:overflow-y-auto">
            {shown.rows.map((c) => <Row key={c.id} customer={c} open={c.id === openId} />)}
            {shown.total > shown.rows.length && shown.rows.length < 500 && (
              <button type="button" onClick={() => setLimit(limit + step)} className={buttonClass("line")}>Ver más</button>
            )}
          </div>
        )}
    </div>
  );
}

function Row({ customer: c, open }: { customer: CustomerRow; open: boolean }) {
  const tag = "rounded-full bg-[#FFD9BF] px-2.5 pt-0.5 pb-1 font-bold text-tinta";
  return (
    <Link href={`/panel/clientes/${c.id}`} aria-current={open ? "true" : undefined}
      className={`flex min-h-18.5 shrink-0 items-center gap-2.5 rounded-[20px] py-2.5 pr-3 pl-4.5 lg:min-h-16.5 lg:rounded-[18px] lg:px-4 ${
        open ? "bg-tinta text-crema" : "bg-white"}`}>
      <span className="min-w-0 flex-1">
        <strong className="block text-lg leading-tight break-words">{c.name}</strong>
        <span className={`mt-0.5 block ${small} ${open ? "text-[#EBD9C8]" : "text-gris-tinta"}`}>{c.info}</span>
        {c.reward && <span className={`mt-1.5 inline-block text-sm lg:hidden ${tag}`}>Premio listo: {c.reward}</span>}
      </span>
      {c.reward && <span className={`hidden shrink-0 text-base lg:block ${tag}`}>Premio listo</span>}
      <span className="lg:hidden"><Icon name="next" size={22} /></span>
    </Link>
  );
}

import Link from "next/link";
import { Suspense } from "react";
import { heading } from "@/components/brand";
import { dayKey, dayTitle, hourText, momentText } from "@/lib/dates";
import { getPanel, isId, loadEvents, loadHome, type PanelEvent, type PanelHome } from "@/lib/panel/data";
import { eventStaff, eventText, REASONS } from "@/lib/panel/texts";
import type { SymbolName } from "@/lib/wallet/symbols";
import { buttonClass, card, Empty, EventList, EventRow, EventStamp, EventTag, isManual, Loading, small, Title } from "../ui";

// Everything that happened, with a filter to review the manual stamps.
// The filter lives in the address: /panel/historial?ver=manuales&quien=...
export default function HistoryPage({ searchParams }: PageProps<"/panel/historial">) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4.5 px-5 pt-5 pb-7 lg:mx-0 lg:max-w-280 lg:gap-6 lg:px-10 lg:py-9">
      <Title>Historial</Title>
      <Suspense fallback={<Loading />}><History searchParams={searchParams} /></Suspense>
    </main>
  );
}

const PAGE = 50;
const VIEWS = [
  { id: "todo", name: "Todo", kind: "all" },
  { id: "manuales", name: "Manuales", kind: "manual" },
  { id: "ajustes", name: "Ajustes", kind: "adjust" },
  { id: "premios", name: "Premios", kind: "reward" },
] as const;

async function History({ searchParams }: Pick<PageProps<"/panel/historial">, "searchParams">) {
  const params = await searchParams;
  const { shop } = await getPanel();
  const view = VIEWS.find((v) => v.id === params.ver) ?? VIEWS[0];
  const manual = view.kind === "manual";
  const adjust = view.kind === "adjust";
  const staffId = manual && isId(params.quien) ? params.quien : undefined;
  const more = Math.min(Math.max(Number(params.mas) || 0, 0), 19); // times "Ver anteriores" was tapped

  const limit = PAGE * (Math.floor(more) + 1);
  const [found, home] = await Promise.all([
    loadEvents({ kind: view.kind, staffId, limit: limit + 1 }), // one extra: is there more?
    manual || adjust ? loadHome() : null,
  ]);
  let events = found.slice(0, limit);
  // Manual ones and adjustments start with this week, like the number on the home.
  if (home && more === 0) events = events.filter((e) => new Date(e.at) >= new Date(home.weekStart));
  const hasMore = found.length > events.length && more < 19;

  const address = (change: { ver?: string; quien?: string; mas?: number }) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(change)) if (value) query.set(key, String(value));
    return `/panel/historial${query.size ? `?${query}` : ""}`;
  };

  return (
    <>
      <div className="flex flex-col gap-4.5 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-3.5">
        <div role="group" aria-label="Qué ver" className="flex gap-[clamp(4px,1.5vw,8px)]">
          {VIEWS.map((v) => (
            <Chip key={v.id} on={v === view} href={address({ ver: v.id === "todo" ? undefined : v.id })} className="h-12 max-lg:flex-auto">{v.name}</Chip>
          ))}
        </div>
        {home && manual && <ManualFilter home={home} staffId={staffId} address={address} />}
        {home && adjust && (
          <section className={`${card} px-4.5 pt-4 pb-4.5 lg:w-full lg:bg-transparent lg:p-0`}>
            <strong className={`${heading} block text-[21px] leading-tight`}>{home.adjusted === 1 ? "1 ajuste esta semana" : `${home.adjusted} ajustes esta semana`}</strong>
            <span className={`mt-1 block text-gris-tinta ${small}`}>Los hiciste vos desde la ficha del cliente. No cuentan en los sellos de la semana.</span>
          </section>
        )}
      </div>

      {events.length === 0 && (
        manual ? <Empty title="Ningún sello manual esta semana">Todos los sellos se sumaron escaneando la tarjeta.</Empty>
          : adjust ? <Empty title="Ningún ajuste esta semana">Para corregir los sellos de un cliente, entrá a su ficha y tocá “Ajustar sellos”.</Empty>
          : view.kind === "reward" ? <Empty title="Todavía no se canjeó ningún premio" />
          : <Empty title="Todavía no hay movimientos">Cuando sumen el primer sello, lo vas a ver acá.</Empty>
      )}
      {events.length > 0 && (
        <>
          <div className="flex flex-col gap-4.5 lg:hidden"><Days events={events} symbol={shop.card_symbol} /></div>
          <div className="hidden lg:block"><Table events={events} symbol={shop.card_symbol} /></div>
        </>
      )}
      {hasMore && (
        <Link href={address({ ver: view.id === "todo" ? undefined : view.id, quien: staffId, mas: more + 1 })} scroll={false} className={buttonClass("line")}>
          {home ? "Ver semanas anteriores" : "Ver días anteriores"}
        </Link>
      )}
    </>
  );
}

function Chip({ on, href, className, children }: { on: boolean; href: string; className: string; children: React.ReactNode }) {
  return (
    <Link href={href} scroll={false} replace aria-current={on ? "true" : undefined}
      className={`flex items-center justify-center rounded-[14px] border-2 border-tinta px-[clamp(4px,1.6vw,14px)] text-[clamp(14px,4.2vw,16px)] font-bold whitespace-nowrap lg:text-[17px] ${
        on ? "bg-tinta text-crema" : ""} ${className}`}>
      {children}
    </Link>
  );
}

function ManualFilter({ home, staffId, address }: {
  home: PanelHome; staffId?: string; address: (change: { ver: string; quien?: string }) => string;
}) {
  const total = home.manual.reduce((sum, m) => sum + m.count, 0);
  return (
    <section className={`${card} flex flex-col gap-3 px-4.5 pt-4 pb-4.5 lg:contents`}>
      <div className="lg:order-last lg:w-full">
        <strong className={`${heading} block text-[21px] leading-tight`}>{total === 1 ? "1 manual esta semana" : `${total} manuales esta semana`}</strong>
        <span className={`mt-1 block text-gris-tinta ${small}`}>Son los sumados desde “Buscar cliente”, sin escanear la tarjeta.</span>
      </div>
      {home.manual.length > 0 && (
        <div role="group" aria-label="Empleado" className="flex flex-wrap gap-2">
          <Chip on={!staffId} href={address({ ver: "manuales" })} className="h-11">Todos</Chip>
          {home.manual.map((m) => (
            <Chip key={m.staffId} on={m.staffId === staffId} href={address({ ver: "manuales", quien: m.staffId })} className="h-11">{m.name} {m.count}</Chip>
          ))}
        </div>
      )}
    </section>
  );
}

// Phone: one white card per day.
function Days({ events, symbol }: { events: PanelEvent[]; symbol: SymbolName }) {
  const days: PanelEvent[][] = [];
  for (const e of events) {
    const last = days.at(-1);
    if (last && dayKey(new Date(last[0].at)) === dayKey(new Date(e.at))) last.push(e);
    else days.push([e]);
  }
  return days.map((day) => (
    <section key={day[0].id} className="flex flex-col gap-2">
      <h2 className="text-base font-bold">{dayTitle(day[0].at)}</h2>
      <EventList>{day.map((e) => <EventRow key={e.id} event={e} symbol={symbol} when={hourText(e.at)} />)}</EventList>
    </section>
  ));
}

// Computer: a table.
function Table({ events, symbol }: { events: PanelEvent[]; symbol: SymbolName }) {
  const cell = "border-t border-[#EADFD3] px-3 py-3 text-left first:pl-6 last:pr-6";
  return (
    <div className={`${card} overflow-x-auto py-1.5`}>
      <table className="w-full min-w-190 border-separate border-spacing-0">
        <thead>
          <tr>{["Cuándo", "Cliente", "Qué pasó", "Quién", "Cómo"].map((t) => (
            <th key={t} scope="col" className="px-3 py-3 text-left font-medium text-gris-tinta first:pl-6 last:pr-6">{t}</th>
          ))}</tr>
        </thead>
        <tbody>
          {events.map((e) => (
            <tr key={e.id}>
              <td className={`${cell} whitespace-nowrap`}>{momentText(e.at)}</td>
              <th scope="row" className={`${cell} font-bold`}>
                {e.customerId
                  ? <Link href={`/panel/clientes/${e.customerId}`} className="underline underline-offset-3">{e.customer}</Link>
                  : <span className="text-gris-tinta">{e.customer}</span>}
              </th>
              <td className={cell}><span className="flex items-center gap-2.5"><EventStamp event={e} symbol={symbol} className="size-7.5" /><span>{eventText(e)}{e.reason && <span className="block text-gris-tinta">{REASONS[e.reason]}</span>}</span></span></td>
              <td className={cell}>{eventStaff(e)}</td>
              <td className={cell}>{e.type === "adjust" || isManual(e) ? <EventTag event={e} /> : e.source === "qr" ? "QR" : e.source === "manual" ? "Manual" : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

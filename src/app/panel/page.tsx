import Link from "next/link";
import { Suspense } from "react";
import { heading, Icon, LogoMark } from "@/components/brand";
import { getPanel, loadEvents, loadHome, type PanelHome, type PanelShop } from "@/lib/panel/data";
import { SCALLOP } from "@/lib/wallet/symbols";
import { signOut } from "../login/actions";
import { ButtonLink, card, EventList, EventRow, Loading, small, Subtitle, Title } from "./ui";

// The home of the owner's panel: this week's numbers and the last movements.
export default function HomePage() {
  return <Suspense fallback={<Loading />}><Home /></Suspense>;
}

async function Home() {
  const { shop } = await getPanel();
  const home = await loadHome();
  if (home.firstDay) return <FirstDay shop={shop} />;

  const events = await loadEvents({ limit: 10 });
  const manual = home.manual.reduce((sum, m) => sum + m.count, 0);
  const redeemed = home.rewards.reduce((sum, r) => sum + r.count, 0);

  return (
    <div className="mx-auto w-full max-w-xl lg:mx-0 lg:flex lg:max-w-280 lg:flex-col lg:gap-6 lg:px-10 lg:py-9">
      <div className="lg:flex lg:gap-5">
        <header className="bg-mandarina px-5 pt-4 pb-6.5 lg:flex lg:flex-1 lg:items-center lg:rounded-[28px] lg:px-7">
          <TopLine shop={shop} />
          <div className="mt-4 flex items-center gap-4.5 lg:mt-0 lg:gap-7">
            <BigNumber stamps={home.stamps} />
            <div className="min-w-0">
              <h1 className={`${heading} text-[32px] leading-[1.05] font-extrabold lg:text-[44px]`}>Esta semana</h1>
              <p className="mt-2 leading-snug lg:text-[19px]"><Compared home={home} /></p>
            </div>
          </div>
        </header>
        <div className="flex flex-col gap-4 px-5 pt-5 lg:w-95 lg:px-0 lg:pt-0">
          <div className="grid grid-cols-2 gap-3 lg:gap-4">
            <NumberCard href="/panel/clientes" value={home.customers} name={home.customers === 1 ? "cliente" : "clientes"}
              detail={home.newCustomers === 0 ? "Ninguno nuevo esta semana" : `${home.newCustomers} ${home.newCustomers === 1 ? "nuevo" : "nuevos"} esta semana`} />
            <NumberCard href="/panel/historial?ver=premios" value={redeemed} name={redeemed === 1 ? "premio canjeado" : "premios canjeados"}
              detail={redeemed === 0 ? "Todavía ninguno esta semana" : `Esta semana. ${home.rewards.map((r) => `${r.name}: ${r.count}`).join(". ")}`} />
          </div>
          {manual > 0 && (
            <Link href="/panel/historial?ver=manuales" className="flex items-center gap-3 rounded-3xl border-2 border-tinta py-3.5 pr-3.5 pl-4.5">
              <span className="min-w-0 flex-1">
                <strong className={`${heading} block text-xl leading-tight`}>{manual === 1 ? "1 sello manual" : `${manual} sellos manuales`}</strong>
                <span className={`mt-1 block text-gris-tinta ${small}`}>
                  {manual === 1 ? "Se sumó" : "Se sumaron"} esta semana sin escanear la tarjeta. {manual === 1 ? "Dale" : "Dales"} una mirada.
                </span>
              </span>
              <Icon name="next" />
            </Link>
          )}
        </div>
      </div>
      <section className="flex flex-col gap-2 px-5 pt-4 pb-7 lg:p-0">
        <div className="flex min-h-11 items-center justify-between">
          <Subtitle>Lo último</Subtitle>
          <Link href="/panel/historial" className="flex min-h-11 items-center font-bold underline underline-offset-3">Ver historial</Link>
        </div>
        {events.length === 0 ? <p className="text-gris-tinta">Todavía no hay movimientos.</p> : (
          <EventList>
            {events.map((e, i) => (
              // The phone shows 3; the computer has room for all of them.
              <EventRow key={e.id} event={e} symbol={shop.card_symbol} className={i >= 3 ? "max-lg:hidden" : ""} />
            ))}
          </EventList>
        )}
      </section>
    </div>
  );
}

// Shop name and "Cerrar sesión", only on the phone (the computer has them on the left).
function TopLine({ shop }: { shop: PanelShop }) {
  return (
    <div className="flex items-center gap-2.5 lg:hidden">
      <LogoMark size={34} fill="#FFF4E8" />
      <strong className="min-w-0 flex-1 truncate">{shop.name}</strong>
      <form action={signOut}>
        <button type="submit" aria-label="Cerrar sesión" className="flex size-11 cursor-pointer items-center justify-center"><Icon name="out" /></button>
      </form>
    </div>
  );
}

function BigNumber({ stamps }: { stamps: number }) {
  return (
    <div className="relative size-[clamp(132px,42vw,164px)] shrink-0 lg:size-50">
      <svg viewBox="0 0 48 48" aria-hidden className="absolute inset-0 -rotate-7"><polygon points={SCALLOP} fill="#16131F" /></svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-crema">
        <strong className={`${heading} leading-[.95] font-extrabold ${stamps > 999 ? "text-[46px] lg:text-[58px]" : "text-[66px] lg:text-[82px]"}`}>{stamps}</strong>
        <span className="font-bold">{stamps === 1 ? "sello" : "sellos"}</span>
      </div>
    </div>
  );
}

function Compared({ home }: { home: PanelHome }) {
  const more = home.stamps - home.stampsLastWeek;
  const text = "que la semana pasada a esta altura";
  if (home.stampsLastWeek === 0) return "La semana pasada a esta altura no había ninguno";
  if (more === 0) return `Los mismos ${text}`;
  return <><strong>{Math.abs(more)} {more > 0 ? "más" : "menos"}</strong> {text}</>;
}

function NumberCard({ href, value, name, detail }: { href: string; value: number; name: string; detail: string }) {
  return (
    <Link href={href} className={`${card} flex flex-col p-4`}>
      <strong className={`${heading} text-[46px] leading-none font-extrabold`}>{value}</strong>
      <strong className="mt-1.5 leading-tight lg:text-lg">{name}</strong>
      <span className={`mt-1 text-gris-tinta ${small}`}>{detail}</span>
    </Link>
  );
}

function FirstDay({ shop }: { shop: PanelShop }) {
  return (
    <div className="mx-auto w-full max-w-xl lg:mx-0 lg:p-10">
      <header className="bg-mandarina px-5 pt-4 pb-7.5 lg:rounded-[28px] lg:p-8">
        <TopLine shop={shop} />
        <Title className="mt-6 text-[42px] lg:mt-0">Todavía no tenés clientes</Title>
        <p className="mt-3.5 text-lg">Cuando alguien escanee el QR del mostrador y se anote, lo vas a ver acá.</p>
      </header>
      <section className={`${card} mx-5 my-5 p-5 lg:mx-0`}>
        <Subtitle>Probalo vos primero</Subtitle>
        <p className="mt-1.5 mb-4 text-gris-tinta">Anotate con tu WhatsApp y mirá cómo queda la tarjeta en tu celular.</p>
        <ButtonLink href={`/c/${shop.slug}`} kind="tinta">Abrir la página de registro</ButtonLink>
      </section>
    </div>
  );
}

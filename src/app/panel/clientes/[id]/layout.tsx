import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { heading, Icon, Stamp } from "@/components/brand";
import { dateText, momentText, visitText } from "@/lib/dates";
import { getPanel, loadCustomer, loadEvents, loadExtraLabels, type PanelCustomer, type PanelShop } from "@/lib/panel/data";
import { eventStaff, eventText, nextRewardText } from "@/lib/panel/texts";
import { formatPhoneAr } from "@/lib/signup/form";
import { cardShades } from "@/lib/wallet/colors";
import { ButtonLink, card, Empty, EventList, EventStamp, isManual, Loading, ManualTag, small, Subtitle, Title } from "../../ui";
import { BackLink, CustomerPane } from "./windows";

// One customer: card, details, promos and history. The pages inside
// (reenviar, editar, promos, borrar) open over it: a new screen on the
// phone, a window on a computer.
export default function CustomerLayout({ children, params }: LayoutProps<"/panel/clientes/[id]">) {
  return (
    <>
      <Suspense>
        <CustomerPane>
          <Suspense fallback={<Loading />}><Customer params={params} /></Suspense>
        </CustomerPane>
      </Suspense>
      {children}
    </>
  );
}

const HISTORY = 100;

async function Customer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { shop } = await getPanel();
  const customer = await loadCustomer(id);
  if (!customer) {
    return (
      <>
        <BackLink href="/panel/clientes">Clientes</BackLink>
        <Empty title="Este cliente no está en tu lista">Puede ser que lo hayan borrado.</Empty>
      </>
    );
  }
  const c = customer;
  const base = `/panel/clientes/${c.id}`;
  const [events, labels] = await Promise.all([
    loadEvents({ customerId: c.id, limit: HISTORY }),
    Object.keys(c.extra).length > 0 ? loadExtraLabels() : new Map<string, string>(),
  ]);

  return (
    <>
      <header className="flex flex-col gap-1 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-3.5">
        <BackLink href="/panel/clientes">Clientes</BackLink>
        <div className="min-w-0 lg:flex-[1_1_260px]">
          <Title className="text-[38px] lg:text-[34px]">{c.name}</Title>
          <p className="mt-1 text-gris-tinta">
            {c.lastVisit ? `Vino ${visitText(c.lastVisit)}` : "Todavía no vino a sumar"} · Tiene la tarjeta desde el {dateText(c.createdAt)}
          </p>
        </div>
        <ButtonLink href={`${base}/reenviar`} kind="mandarina" icon="send" className="hidden lg:flex lg:h-13 lg:w-auto lg:text-lg">Reenviar tarjeta</ButtonLink>
      </header>
      <CardPreview shop={shop} customer={c} />
      <ButtonLink href={`${base}/reenviar`} kind="mandarina" icon="send" className="lg:hidden">Reenviar tarjeta</ButtonLink>

      <section className={`${card} px-4.5 pt-2 pb-2.5`}>
        <div className="flex items-center justify-between">
          <Subtitle>Sus datos</Subtitle>
          <Link href={`${base}/editar`} className="flex min-h-11 items-center gap-1.5 font-bold"><Icon name="edit" size={20} />Editar</Link>
        </div>
        <dl>
          <Detail name="WhatsApp">{formatPhoneAr(c.phone)}</Detail>
          <Detail name="Nacimiento">{c.birthDate ? c.birthDate.split("-").reverse().join("/") : "—"}</Detail>
          <Detail name="Email">{c.email ?? "—"}</Detail>
          {Object.entries(c.extra).map(([key, value]) => (
            <Detail key={key} name={labels.get(key) ?? key}>{value === true ? "Sí" : value === false ? "No" : value}</Detail>
          ))}
        </dl>
      </section>

      <section className={`${card} flex items-center gap-3.5 px-4.5 py-3.5`}>
        <div className="min-w-0 flex-1">
          <Subtitle>{c.marketing ? "Recibe promos" : "No recibe promos"}</Subtitle>
          <p className={`mt-1 text-gris-tinta ${small}`}>
            {c.marketing
              ? c.consentAt && `Las aceptó el ${dateText(c.consentAt)}`
              : "Si las quiere, las acepta escaneando el QR del mostrador"}
          </p>
        </div>
        {c.marketing && (
          <Link href={`${base}/promos`} className="flex min-h-11 items-center rounded-[14px] border-2 border-tinta px-4.5 font-bold">Apagar</Link>
        )}
      </section>

      <section className="flex flex-col gap-2.5">
        <Subtitle>Su historial</Subtitle>
        {events.length === 0 ? <p className="text-gris-tinta">Todavía no hay movimientos.</p> : (
          <EventList>
            {events.map((e) => (
              <div key={e.id} className="flex items-center gap-3 border-[#EADFD3] px-3.5 py-2.5 not-first:border-t">
                <EventStamp event={e} symbol={shop.card_symbol} className="size-9" />
                <span className="min-w-0 flex-1">
                  <strong className="block leading-tight">{eventText(e)}</strong>
                  <span className={`block text-gris-tinta ${small}`}>{momentText(e.at)} · {eventStaff(e)}</span>
                </span>
                {isManual(e) && <ManualTag />}
              </div>
            ))}
          </EventList>
        )}
        {events.length === HISTORY && <p className={`text-gris-tinta ${small}`}>Mostramos los últimos {HISTORY} movimientos.</p>}
      </section>

      <Link href={`${base}/borrar`} className="flex min-h-11 items-center gap-2 self-center font-bold text-[#B3261E] underline underline-offset-3">
        <Icon name="trash" size={20} />Borrar cliente
      </Link>
    </>
  );
}

function Detail({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-t border-[#EADFD3] py-2">
      <dt className="text-gris-tinta">{name}</dt>
      <dd className="min-w-0 text-right font-bold wrap-anywhere">{children}</dd>
    </div>
  );
}

// The card as the customer sees it, in the shop's colors.
function CardPreview({ shop, customer: c }: { shop: PanelShop; customer: PanelCustomer }) {
  const p = shop.program;
  const shades = cardShades(shop.brand_color, shop.stamp_color);
  const next = nextRewardText(p, c);
  return (
    <section aria-label="Tarjeta" className="rounded-3xl px-4 py-4.5" style={{ background: shop.brand_color, color: shades.text }}>
      <div className="flex items-baseline justify-between gap-3 px-1">
        <strong className="text-lg">{c.stamps} de {p.stamps_required} sellos</strong>
        {c.expiresAt && <span className={small}>Vencen el {dateText(c.expiresAt)}</span>}
      </div>
      <div role="img" aria-label={`${c.stamps} de ${p.stamps_required} sellos`}
        className={`mt-3.5 grid justify-center gap-x-[clamp(8px,3vw,12px)] gap-y-2.5 rounded-[18px] py-4 xl:gap-x-6 ${p.stamps_required === 8 ? "grid-cols-[repeat(4,auto)]" : "grid-cols-[repeat(5,auto)]"}`}
        style={{ background: shades.panel }}>
        {Array.from({ length: p.stamps_required }, (_, i) => i + 1).map((n) => {
          const size = "size-[clamp(36px,12.5vw,50px)] lg:size-12 xl:size-14.5";
          if (n <= c.stamps) return <Stamp key={n} symbol={shop.card_symbol} fill={shop.stamp_color} line={shop.brand_color} className={size} />;
          const reward = n === p.middle_reward_at || n === p.stamps_required;
          return (
            <span key={n} className={`${size} ${heading} flex items-center justify-center rounded-full text-lg font-bold ${reward ? "border-3" : "border-2"}`}
              style={{ borderColor: reward ? shop.stamp_color : shades.emptyRing }}>
              {reward ? n : ""}
            </span>
          );
        })}
      </div>
      <p className="mx-1 mt-3.5">{next.label}: <strong>{next.value}</strong></p>
    </section>
  );
}

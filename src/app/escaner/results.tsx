"use client";

import { useEffect, useState, type ReactNode } from "react";
import { nextRewardField } from "@/lib/rewards";
import type { Reward, ScannerCard } from "@/lib/scanner/types";
import { SCALLOP, SYMBOLS, type SymbolName } from "@/lib/wallet/symbols";
import { Actions, BigStamp, Button, heading, Icon, Screen, StampGrid, type IconName } from "./ui";

// The screens that say what happened: stamp added, reward ready,
// redeemed, undone, already stamped today, no internet.

const TIME_ZONE = "America/Argentina/Buenos_Aires";
const format = (at: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-AR", { timeZone: TIME_ZONE, ...options }).format(new Date(at));
const time = (at: string) => format(at, { hour: "numeric", minute: "2-digit", hour12: false });
const day = (at: string) => format(at, { weekday: "long", day: "numeric", month: "2-digit" }).replace(",", "");

export const pendingName = (c: ScannerCard) => (c.pending === "middle" ? c.middleName : c.rewardName) ?? c.rewardName;

function NextReward({ card }: { card: ScannerCard }) {
  const next = nextRewardField(
    {
      stamps_required: card.required,
      reward_name: card.rewardName,
      middle_reward_at: card.middleAt,
      middle_reward_name: card.middleName,
    },
    card.stamps,
    card.middleRedeemed,
  );
  return <>{next.label}: <strong>{next.value.charAt(0).toLowerCase() + next.value.slice(1)}</strong></>;
}

function Grid({ card, symbol, onMandarina }: { card: ScannerCard; symbol: SymbolName; onMandarina?: boolean }) {
  return <StampGrid earned={card.stamps} total={card.required} middleAt={card.middleAt} symbol={symbol} onMandarina={onMandarina} />;
}

function Result({ stamp, title, name, children, grid }: {
  stamp: ReactNode; title: string; name?: string; children: ReactNode; grid?: ReactNode;
}) {
  return (
    <main className="flex flex-col items-center px-5 pt-[clamp(16px,4dvh,44px)] text-center">
      {stamp}
      <h1 role="status" className={`${heading} mt-[2dvh] text-[clamp(32px,5dvh,44px)] leading-[1.05] font-extrabold`}>{title}</h1>
      {name && <p className="mt-2 text-2xl leading-tight font-bold break-words">{name}</p>}
      <p className="mt-1.5 text-lg leading-snug">{children}</p>
      {grid && <div className="mt-[2.5dvh]">{grid}</div>}
    </main>
  );
}

// Counts down and goes back to the camera by itself.
const SECONDS = 5;
function BackNote({ onBack }: { onBack: () => void }) {
  const [left, setLeft] = useState(SECONDS);
  useEffect(() => {
    if (left === 0) return onBack();
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left, onBack]);
  return <>Vuelve solo a la cámara en {left} {left === 1 ? "segundo" : "segundos"}</>;
}

type Common = { symbol: SymbolName; onBack: () => void };

export function StampedView({ card, expired, busy, symbol, onUndo, onBack }: Common & {
  card: ScannerCard; expired: boolean; busy: boolean; onUndo: () => void;
}) {
  return (
    <Screen tone="mandarina">
      <Result stamp={<BigStamp press symbol={symbol} />} title="Sello sumado" name={card.name}
        grid={<Grid card={card} symbol={symbol} onMandarina />}>
        {expired && <>Sus sellos anteriores habían vencido: empieza de nuevo.<br /></>}
        <NextReward card={card} />
      </Result>
      <Actions note={busy ? "Un momento…" : <BackNote onBack={onBack} />}>
        <Button kind="line" icon="undo" disabled={busy} onClick={onUndo}>Deshacer</Button>
        <Button icon="camera" onClick={onBack}>Escanear otro</Button>
      </Actions>
    </Screen>
  );
}

// A reward can be redeemed. "stamped" = this same visit added a stamp.
export function RewardView({ card, stamped, busy, symbol, onRedeem, onBack }: Common & {
  card: ScannerCard; stamped: boolean; busy: boolean; onRedeem: () => void;
}) {
  const main = card.pending === "main";
  const why = stamped ? `Sumó el sello ${card.stamps} y tiene premio`
    : card.stamps >= card.required ? "Completó la tarjeta"
    : "Hoy ya sumó, y tiene un premio para canjear";
  return (
    <Screen tone="crema">
      <main className="px-5 pt-[clamp(14px,3.5dvh,40px)] text-center">
        <p className="text-[22px] leading-tight font-bold break-words">{card.name}</p>
        <p role="status" className="mt-0.5 text-lg leading-snug">{why}</p>
        <div className="relative mx-auto mt-[1.5dvh] size-(--s) [--s:clamp(170px,33dvh,300px)]">
          <svg viewBox="0 0 48 48" aria-hidden className="absolute inset-0 size-full">
            <polygon points={SCALLOP} fill="#FF7A2F" />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-[3%] px-[11%]">
            <svg viewBox="0 0 24 24" aria-hidden className="size-[18%]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              {SYMBOLS[symbol]}
            </svg>
            <h1 className={`${heading} max-w-full text-[calc(var(--s)*.125)] leading-none font-extrabold break-words`}>{pendingName(card)}</h1>
          </div>
        </div>
        <div className="mt-[1.8dvh]"><Grid card={card} symbol={symbol} /></div>
        <p className="mt-[1.5dvh] leading-snug text-gris-tinta">
          {main ? "Al canjear, la tarjeta vuelve a empezar de cero." : "Si lo deja para otro día, el premio queda guardado."}
        </p>
      </main>
      <Actions>
        <Button kind="line" disabled={busy} onClick={onBack}>Lo deja para otro día</Button>
        <Button icon="check" disabled={busy} onClick={onRedeem}>{busy ? "Canjeando…" : "Canjear ahora"}</Button>
      </Actions>
    </Screen>
  );
}

const shortDay = (date: string) => date.slice(5).split("-").reverse().join("/"); // "2027-01-05" → "05/01"

// It's their birthday (or it was, in the last 7 days): the shop's gift.
export function BirthdayView({ card, stamped, busy, symbol, onRedeem, onBack }: Common & {
  card: ScannerCard; stamped: boolean; busy: boolean; onRedeem: () => void;
}) {
  const b = card.birthday;
  if (!b) return null;
  const why = stamped ? `Sumó el sello ${card.stamps}`
    : card.blockedToday === "redeem" ? "Hoy ya canjeó" : card.blockedToday ? "Hoy ya sumó" : "Completó la tarjeta";
  const when = b.today ? "¡y cumple años!" : `¡y cumplió años el ${shortDay(b.on)}!`;
  return (
    <Screen tone="crema">
      <main className="px-5 pt-[clamp(14px,3.5dvh,40px)] text-center">
        <p className="text-[22px] leading-tight font-bold break-words">{card.name}</p>
        <p role="status" className="mt-0.5 text-lg leading-snug">{why}, {when}</p>
        <div className="relative mx-auto mt-[1.5dvh] size-(--s) [--s:clamp(140px,29dvh,300px)]">
          <svg viewBox="0 0 48 48" aria-hidden className="absolute inset-0 size-full"><polygon points={SCALLOP} fill="#FF7A2F" /></svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-[3%] px-[11%]">
            <Icon name="gift" size={44} />
            <h1 className={`${heading} max-w-full text-[calc(var(--s)*.115)] leading-none font-extrabold break-words`}>{b.gift ?? "Una sorpresa"}</h1>
          </div>
        </div>
        <div className="mt-[1.8dvh]"><Grid card={card} symbol={symbol} /></div>
        <p className="mt-[1.5dvh] leading-snug text-gris-tinta">
          {b.gift ? "Es su regalo de cumple." : "Elegí vos qué le das."} No le saca sellos.<br />Lo puede usar hasta el {shortDay(b.until)}.
        </p>
      </main>
      <Actions>
        <Button kind="line" disabled={busy} onClick={onBack}>Lo deja para otro día</Button>
        <Button icon="check" disabled={busy} onClick={onRedeem}>{busy ? "Un momento…" : "Regalo canjeado"}</Button>
      </Actions>
    </Screen>
  );
}

export function RedeemedView({ card, reward, busy, symbol, onUndo, onRedeemNext, onBack }: Common & {
  card: ScannerCard; reward: Reward; busy: boolean; onUndo: () => void; onRedeemNext: () => void;
}) {
  const gift = reward === "birthday";
  const name = gift ? "¡Feliz cumple!" : `${reward === "main" ? card.rewardName : card.middleName}.`;
  return (
    <Screen tone="mandarina">
      <Result stamp={<BigStamp press icon="check" />} title={gift ? "Regalo canjeado" : "Premio canjeado"} name={card.name}
        grid={<Grid card={card} symbol={symbol} onMandarina />}>
        {name} {reward === "main"
          ? <>Empieza una <strong>tarjeta nueva</strong></>
          : <>Sigue con <strong>{card.stamps} de {card.required}</strong></>}
      </Result>
      {/* With another reward waiting, it doesn't go back by itself. */}
      <Actions note={busy ? "Un momento…" : card.pending ? null : <BackNote onBack={onBack} />}>
        <Button kind="line" icon="undo" disabled={busy} onClick={onUndo}>Deshacer</Button>
        {card.pending && <Button icon="check" small disabled={busy} onClick={onRedeemNext}>Canjear {pendingName(card)}</Button>}
        <Button icon="camera" kind={card.pending ? "line" : "tinta"} onClick={onBack}>Escanear otro</Button>
      </Actions>
    </Screen>
  );
}

export function UndoneView({ card, undone, symbol, onBack }: Common & { card: ScannerCard; undone: "stamp" | "redeem" }) {
  return (
    <Screen tone="crema">
      <Result stamp={<BigStamp icon="undo" />} title={undone === "stamp" ? "Sello deshecho" : "Canje deshecho"} name={card.name}
        grid={<Grid card={card} symbol={symbol} />}>
        Quedó en {card.stamps} de {card.required} sellos
      </Result>
      <Actions><Button icon="camera" onClick={onBack}>Escanear otro</Button></Actions>
    </Screen>
  );
}

export function AlreadyView({ card, symbol, onBack }: Common & { card: ScannerCard }) {
  const title = card.blockedToday === "redeem" ? "Hoy ya canjeó su premio"
    : card.maxPerDay === 1 ? "Ya sumó su sello de hoy" : `Ya sumó sus ${card.maxPerDay} sellos de hoy`;
  return (
    <Screen tone="crema">
      <Result stamp={<BigStamp icon="clock" />} title={title} name={card.name} grid={<Grid card={card} symbol={symbol} />}>
        {card.lastVisit && `Hoy a las ${time(card.lastVisit.at)}, con ${card.lastVisit.staff}`}
      </Result>
      <p className="mt-[2dvh] px-5 text-center text-lg leading-snug">No se sumó otro. Puede volver a sumar <strong>mañana</strong>.</p>
      <Actions><Button icon="camera" onClick={onBack}>Escanear otro</Button></Actions>
    </Screen>
  );
}

// A customer found by searching: here the staff does tap "Sumar sello".
export function CustomerView({ card, busy, symbol, onStamp, onSearch }: {
  card: ScannerCard; busy: boolean; symbol: SymbolName; onStamp: () => void; onSearch: () => void;
}) {
  return (
    <Screen tone="crema">
      <main className="px-5 pt-[clamp(16px,4dvh,36px)] pb-3">
        <h1 className={`${heading} text-[clamp(32px,5dvh,40px)] leading-[1.05] font-extrabold break-words`}>{card.name}</h1>
        <p className="mt-2 text-lg leading-snug text-gris-tinta">
          WhatsApp terminado en <strong className="text-tinta">{card.phoneEnd}</strong><br />
          {card.lastVisit ? `Última visita: ${day(card.lastVisit.at)}` : "Todavía sin visitas registradas"}
        </p>
        <div className="mt-[2.5dvh] rounded-3xl bg-white px-3 pt-[2.5dvh] pb-[2dvh] text-center">
          <Grid card={card} symbol={symbol} />
          <p className="mt-[1.8dvh] text-lg leading-snug"><strong>{card.stamps} de {card.required} sellos</strong><br /><NextReward card={card} /></p>
        </div>
        <p className="mt-[2dvh] leading-snug text-gris-tinta">
          ¿Perdió la tarjeta del celular? Que escanee el cartel del mostrador: la recupera con sus sellos.
        </p>
      </main>
      <Actions>
        <Button kind="line" disabled={busy} onClick={onSearch}>Buscar a otra persona</Button>
        <Button kind="mandarina" icon="plus" disabled={busy} onClick={onStamp}>{busy ? "Sumando…" : "Sumar sello"}</Button>
      </Actions>
    </Screen>
  );
}

// Any "couldn't do it" screen: an icon, what happened, and the buttons.
export function ProblemView({ icon, title, name, text, children }: {
  icon: IconName; title: string; name?: string; text: ReactNode; children: ReactNode;
}) {
  return (
    <Screen tone="crema">
      <Result stamp={<BigStamp icon={icon} />} title={title} name={name}>{text}</Result>
      <Actions>{children}</Actions>
    </Screen>
  );
}

export function BlockedCameraView({ onRetry, onSearch }: { onRetry: () => void; onSearch: () => void }) {
  const iphone = /iPhone|iPad/.test(navigator.userAgent);
  const steps = iphone
    ? [<>Tocá el ícono que está al lado de la dirección de la página.</>, <>Entrá a <strong>Configuración del sitio web</strong> y en <strong>Cámara</strong> elegí <strong>Permitir</strong>.</>]
    : [<>Tocá el ícono a la izquierda de la dirección de la página.</>, <>Entrá a <strong>Permisos</strong> y activá <strong>Cámara</strong>.</>];
  steps.push(<>Volvé acá y tocá <strong>Probar de nuevo</strong>.</>);
  return (
    <Screen tone="crema">
      <Result stamp={<BigStamp icon="cameraOff" />} title="No podemos usar la cámara">
        El navegador no nos deja. Se arregla una sola vez:
      </Result>
      <ol className="flex flex-col gap-3.5 px-6 pt-[2.5dvh] pb-3">
        {steps.map((step, i) => (
          <li key={i} className="flex items-start gap-3.5 text-lg leading-snug">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-tinta text-base font-bold text-crema">{i + 1}</span>
            <span className="pt-0.5">{step}</span>
          </li>
        ))}
      </ol>
      <Actions>
        <Button kind="line" icon="search" onClick={onSearch}>Buscar por nombre</Button>
        <Button onClick={onRetry}>Probar de nuevo</Button>
      </Actions>
    </Screen>
  );
}

// The sheet over the camera when the QR is not a card of this shop.
// The camera keeps reading behind it.
export function InvalidSheet({ shopName, onSearch }: { shopName: string; onSearch: () => void }) {
  return (
    <div role="alert" className="absolute inset-x-0 bottom-0 z-10 flex flex-col gap-5 rounded-t-[28px] bg-crema px-5 pt-6 pb-[max(20px,env(safe-area-inset-bottom))] text-tinta">
      <div className="flex items-start gap-3.5">
        <span className="flex size-13 shrink-0 items-center justify-center rounded-full bg-[#FBE4E1] text-[#8C1D15]"><Icon name="close" size={26} /></span>
        <div className="min-w-0">
          <h2 className={`${heading} text-[27px] leading-[1.1] font-extrabold`}>Ese QR no es de una tarjeta de {shopName}</h2>
          <p className="mt-2 text-[17px] leading-snug text-gris-tinta">Pedile que abra la tarjeta en su Wallet. La cámara sigue lista: apuntá de nuevo.</p>
        </div>
      </div>
      <Button icon="search" small onClick={onSearch}>Buscar por nombre o WhatsApp</Button>
    </div>
  );
}

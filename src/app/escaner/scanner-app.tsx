"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CardRef, LastEvent, Reward, ScannerCard, ScannerContext, ScannerRequest, ScannerResponse } from "@/lib/scanner/types";
import { isSymbolName } from "@/lib/wallet/symbols";
import { Camera } from "./camera";
import {
  AlreadyView, BirthdayView, BlockedCameraView, CustomerView, InvalidSheet, ProblemView, RedeemedView, RewardView,
  StampedView, UndoneView,
} from "./results";
import { SearchView } from "./search";
import { LocationView, PinView, WhoView } from "./shift";
import { Button, heading, Icon, LogoMark } from "./ui";

// The scanner: the camera is always on, and the other screens go on top.

type View =
  | { is: "scan"; invalid?: boolean }
  | { is: "location" }
  | { is: "who"; notice?: string }
  | { is: "pin"; person: { id: string; name: string }; error?: string }
  | { is: "search" }
  | { is: "customer"; card: ScannerCard }
  | { is: "stamped"; card: ScannerCard; eventId: string; expired: boolean }
  | { is: "reward"; card: ScannerCard; stamped: boolean; found: CardRef }
  | { is: "birthday"; card: ScannerCard; stamped: boolean; found: CardRef }
  | { is: "redeemed"; card: ScannerCard; reward: Reward; eventId: string; found: CardRef }
  | { is: "undone"; card: ScannerCard; undone: "stamp" | "redeem" }
  | { is: "already"; card: ScannerCard }
  | { is: "too_late" }
  | { is: "failed"; request: ScannerRequest; offline: boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UNDO_MS = 5 * 60_000;
// The same QR is ignored until it's out of the camera for this long, so a
// card left in front of the phone isn't read again and again.
const SAME_QR_MS = 3000;

// Asks our server. Null = no internet, or it took too long.
async function ask(request: ScannerRequest): Promise<ScannerResponse | null> {
  try {
    const response = await fetch("/escaner/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(10_000),
    });
    return (await response.json()) as ScannerResponse;
  } catch {
    return null;
  }
}

export function ScannerApp({ initial }: { initial: ScannerContext }) {
  const { shop, staff, locations } = initial;
  const symbol = isSymbolName(shop.symbol) ? shop.symbol : "cup";

  const [locationId, setLocationId] = useState(initial.locationId);
  const [staffId, setStaffId] = useState(initial.staffId);
  const [last, setLast] = useState<LastEvent | null>(initial.last);
  const [stripNote, setStripNote] = useState<string | null>(null);
  const [cameraBlocked, setCameraBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<View>(
    !initial.locationId && locations.length > 1 ? { is: "location" } : initial.staffId ? { is: "scan" } : { is: "who" },
  );

  const working = useRef(false);
  const seen = useRef({ code: "", at: 0 });
  const me = staff.find((s) => s.id === staffId) ?? null;

  const toCamera = useCallback(() => {
    seen.current.at = Date.now(); // the last card may still be in front
    setView({ is: "scan" });
  }, []);

  // Sends something to the server, one thing at a time, and shows the result.
  async function send(request: ScannerRequest) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    const r = await ask(request);
    working.current = false;
    setBusy(false);
    show(request, r);
  }

  function show(request: ScannerRequest, r: ScannerResponse | null) {
    if (!r || r.status === "error") return setView({ is: "failed", request, offline: !r });

    switch (r.status) {
      case "no_device":
        return window.location.reload(); // the phone was disconnected
      case "no_shift":
        setStaffId(null);
        return setView({ is: "who", notice: "Tu turno terminó. Elegí tu nombre para seguir." });
      case "not_found":
        if ("cardId" in request) return setView({ is: "scan", invalid: true });
        return setView({ is: "search" });

      case "wrong_pin":
      case "locked": {
        const person = request.op === "sign_in" && staff.find((s) => s.id === request.staffId);
        if (!person) return;
        const error = r.status === "wrong_pin"
          ? `PIN incorrecto. Te ${r.attemptsLeft === 1 ? "queda 1 intento" : `quedan ${r.attemptsLeft} intentos`}.`
          : "Demasiados intentos. Esperá 5 minutos y probá de nuevo.";
        return setView({ is: "pin", person, error });
      }

      case "ok":
        if (request.op === "sign_in") {
          setStaffId(request.staffId);
          setLast(r.last ?? null);
          return toCamera();
        }
        if (request.op === "sign_out") {
          setStaffId(null);
          setLast(null);
          return setView({ is: "who" });
        }
        if (request.op === "location") {
          setLocationId(request.locationId);
          return staffId ? toCamera() : setView({ is: "who" });
        }
        return;

      case "stamped":
      case "already":
      case "full": {
        if (request.op !== "stamp") return;
        const stamped = r.status === "stamped" && r.eventId !== null;
        if (stamped) {
          navigator.vibrate?.(80);
          setStripNote(null);
          setLast({ eventId: r.eventId!, type: "stamp", at: new Date().toISOString(), name: r.card.name, stamp: r.card.stamps });
        }
        // The birthday gift goes first; a reward that is ready, after it.
        if (r.card.birthday) return setView({ is: "birthday", card: r.card, stamped, found: refOf(request) });
        if (r.card.pending) return setView({ is: "reward", card: r.card, stamped, found: refOf(request) });
        if (stamped) return setView({ is: "stamped", card: r.card, eventId: r.eventId!, expired: r.expired });
        return setView({ is: "already", card: r.card });
      }

      case "redeemed":
        if (request.op !== "redeem") return;
        navigator.vibrate?.(80);
        setStripNote(null);
        setLast({ eventId: r.eventId, type: "redeem", at: new Date().toISOString(), name: r.card.name, stamp: 0 });
        return setView({ is: "redeemed", card: r.card, reward: request.reward, eventId: r.eventId, found: refOf(request) });
      case "not_ready": // someone redeemed it on another phone
        return setView(r.card.blockedToday ? { is: "already", card: r.card } : { is: "customer", card: r.card });

      case "undone":
        setLast(null);
        return setView({ is: "undone", card: r.card, undone: r.undone });
      case "too_late":
        setLast(null);
        return setView({ is: "too_late" });
    }
  }

  function onCode(text: string) {
    const now = Date.now();
    const same = text === seen.current.code && now - seen.current.at < SAME_QR_MS;
    seen.current = { code: text, at: now };
    if (same || working.current) return;
    // Our QRs only have a random id. Anything else isn't a Sellito card.
    if (!UUID.test(text)) return setView({ is: "scan", invalid: true });
    send({ op: "stamp", cardId: text, requestId: newId() });
  }

  async function undoFromCamera(event: LastEvent) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    const request: ScannerRequest = { op: "undo", eventId: event.eventId };
    const r = await ask(request);
    working.current = false;
    setBusy(false);
    if (r?.status !== "undone") return show(request, r);
    // Stay on the camera: the strip says what happened.
    setLast(null);
    setStripNote(`${r.undone === "stamp" ? "Sello" : "Canje"} deshecho. ${r.card.name}: ${r.card.stamps} de ${r.card.required}.`);
  }

  const redeem = (reward: Reward, found: CardRef) =>
    send({ op: "redeem", reward, requestId: newId(), ...found });

  function pickCustomer(card: ScannerCard) {
    const full = card.stamps >= card.required;
    if (card.birthday && (full || card.blockedToday)) {
      return setView({ is: "birthday", card, stamped: false, found: { customerId: card.customerId } });
    }
    if (card.pending && (full || card.blockedToday)) {
      return setView({ is: "reward", card, stamped: false, found: { customerId: card.customerId } });
    }
    setView(card.blockedToday ? { is: "already", card } : { is: "customer", card });
  }

  const common = { symbol, onBack: toCamera };

  return (
    <>
      {me && !cameraBlocked && (
        <Camera reading={view.is === "scan" && !busy} onCode={onCode} onBlocked={() => setCameraBlocked(true)} />
      )}
      {me && view.is === "scan" && cameraBlocked && (
        <BlockedCameraView onSearch={() => setView({ is: "search" })} onRetry={() => setCameraBlocked(false)} />
      )}

      {me && view.is === "scan" && !cameraBlocked && (
        <ScanOverlay shopName={shop.name} locationName={locations.find((l) => l.id === locationId)?.name}
          staffName={me.name} busy={busy} invalid={view.invalid ?? false} last={last} note={stripNote}
          onWho={() => setView({ is: "who" })} onSearch={() => setView({ is: "search" })} onUndo={undoFromCamera} />
      )}

      {view.is === "location" && (
        <LocationView locations={locations} busy={busy} onPick={(id) => send({ op: "location", locationId: id })} />
      )}
      {view.is === "who" && (
        <WhoView shopName={shop.name} staff={staff} current={me} notice={view.notice ?? null} busy={busy}
          onPick={(person) => setView({ is: "pin", person })} onStay={toCamera} onEnd={() => send({ op: "sign_out" })} />
      )}
      {view.is === "pin" && (
        <PinView key={view.person.id} name={view.person.name} error={view.error ?? null} busy={busy}
          onPin={(pin) => send({ op: "sign_in", staffId: view.person.id, pin })} onBack={() => setView({ is: "who" })} />
      )}
      {view.is === "search" && (
        <SearchView onPick={pickCustomer} onBack={toCamera}
          search={async (query) => {
            const request: ScannerRequest = { op: "search", query };
            const r = await ask(request);
            if (r?.status === "no_shift" || r?.status === "no_device") show(request, r);
            return r;
          }} />
      )}
      {view.is === "customer" && (
        <CustomerView card={view.card} busy={busy} symbol={symbol} onSearch={() => setView({ is: "search" })}
          onStamp={() => send({ op: "stamp", customerId: view.card.customerId, requestId: newId() })} />
      )}
      {view.is === "stamped" && (
        <StampedView {...common} card={view.card} expired={view.expired} busy={busy}
          onUndo={() => send({ op: "undo", eventId: view.eventId })} />
      )}
      {view.is === "reward" && (
        <RewardView {...common} card={view.card} stamped={view.stamped} busy={busy}
          onRedeem={() => view.card.pending && redeem(view.card.pending, view.found)} />
      )}
      {view.is === "birthday" && (
        <BirthdayView {...common} card={view.card} stamped={view.stamped} busy={busy}
          onBack={() => (view.card.pending ? setView({ ...view, is: "reward" }) : toCamera())}
          onRedeem={() => redeem("birthday", view.found)} />
      )}
      {view.is === "redeemed" && (
        <RedeemedView {...common} card={view.card} reward={view.reward} busy={busy}
          onUndo={() => send({ op: "undo", eventId: view.eventId })}
          onRedeemNext={() => view.card.pending && redeem(view.card.pending, view.found)} />
      )}
      {view.is === "undone" && <UndoneView {...common} card={view.card} undone={view.undone} />}
      {view.is === "already" && <AlreadyView {...common} card={view.card} />}
      {view.is === "too_late" && (
        <ProblemView icon="clock" title="Ya no se puede deshacer" text="Pasaron los 5 minutos, o la tarjeta cambió después.">
          <Button icon="camera" onClick={toCamera}>Volver a la cámara</Button>
        </ProblemView>
      )}
      {view.is === "failed" && (
        <ProblemView icon="offline" title={view.offline ? "No hay internet" : "Algo falló"} name={failedText(view.request)}
          text={view.offline
            ? "Fijate el wifi o los datos del celular y tocá Probar de nuevo. Nunca se suma dos veces."
            : "Es un problema nuestro, no tuyo. Esperá unos segundos y tocá Probar de nuevo."}>
          <Button kind="line" icon="camera" disabled={busy} onClick={me ? toCamera : () => setView({ is: "who" })}>
            {me ? "Volver a la cámara" : "Volver"}
          </Button>
          {/* The same request, with the same code: never adds two stamps. */}
          <Button disabled={busy} onClick={() => send(view.request)}>{busy ? "Probando…" : "Probar de nuevo"}</Button>
        </ProblemView>
      )}
    </>
  );
}

function refOf(request: CardRef): CardRef {
  return "cardId" in request ? { cardId: request.cardId } : { customerId: request.customerId };
}

function failedText(request: ScannerRequest): string | undefined {
  if (request.op === "stamp") return "No pudimos confirmar el sello";
  if (request.op === "redeem") return "No pudimos confirmar el canje";
  if (request.op === "undo") return "No pudimos confirmar si se deshizo";
}

// A random code per tap (crypto.randomUUID needs https; this doesn't).
function newId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

// What goes over the camera: who is working, the frame, the last stamp.
function ScanOverlay({ shopName, locationName, staffName, busy, invalid, last, note, onWho, onSearch, onUndo }: {
  shopName: string; locationName?: string; staffName: string; busy: boolean; invalid: boolean;
  last: LastEvent | null; note: string | null; onWho: () => void; onSearch: () => void; onUndo: (e: LastEvent) => void;
}) {
  return (
    <div className="absolute inset-0 flex flex-col">
      <header className="flex h-18 shrink-0 items-center gap-3 bg-tinta pr-3 pl-5">
        <LogoMark size={36} />
        <div className="min-w-0 flex-1">
          <p className={`${heading} truncate text-lg leading-tight font-bold`}>{shopName}</p>
          {locationName && <p className="truncate text-sm text-[#CFC6D6]">{locationName}</p>}
        </div>
        <button type="button" onClick={onWho} aria-label={`${staffName}: cambiar de empleado`}
          className="flex h-12 max-w-[45%] cursor-pointer items-center gap-2 rounded-full bg-[#2F2A3D] px-3.5 font-medium">
          <Icon name="person" size={20} /><span className="truncate">{staffName}</span>
        </button>
      </header>

      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        <svg viewBox="0 0 240 240" aria-hidden className={`w-[62%] max-w-60 ${invalid ? "-translate-y-[20%]" : ""}`} fill="none"
          stroke={invalid ? "#FF8A7D" : "#FF7A2F"} strokeWidth={7} strokeLinecap="round">
          <path d="M4 62V26A22 22 0 0 1 26 4h36M178 4h36a22 22 0 0 1 22 22v36M236 178v36a22 22 0 0 1-22 22h-36M62 236H26a22 22 0 0 1-22-22v-36" />
        </svg>
        <p role="status" className="absolute bottom-4 rounded-full bg-tinta px-4.5 py-2.5 text-lg font-bold">
          {busy ? "Un momento…" : "Apuntá al QR de la tarjeta"}
        </p>
      </div>

      {/* "inert" while the red sheet covers these buttons. */}
      <div inert={invalid && !busy} className="flex shrink-0 flex-col gap-3 bg-tinta px-5 pt-4 pb-[max(20px,env(safe-area-inset-bottom))]">
        <LastStrip last={last} note={note} busy={busy} onUndo={onUndo} />
        <Button kind="crema" icon="search" small onClick={onSearch} disabled={busy}>Buscar por nombre o WhatsApp</Button>
      </div>

      {invalid && !busy && <InvalidSheet shopName={shopName} onSearch={onSearch} />}
    </div>
  );
}

function LastStrip({ last, note, busy, onUndo }: {
  last: LastEvent | null; note: string | null; busy: boolean; onUndo: (e: LastEvent) => void;
}) {
  // The clock, refreshed every 10 seconds, to hide "Deshacer" on time.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(timer);
  }, []);

  const age = last ? now - Date.parse(last.at) : Infinity;
  const box = "flex min-h-19 items-center gap-3 rounded-[20px] bg-[#2F2A3D] py-2.5 pr-2.5 pl-4";
  if (!last || age >= UNDO_MS) {
    return note ? <p role="status" className={`${box} text-[17px] leading-snug font-bold`}>{note}</p> : null;
  }
  const minutes = Math.floor(age / 60_000);
  return (
    <div className={box}>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[17px] leading-snug font-bold">{last.name}</p>
        <p className="text-[15px] text-[#CFC6D6]">
          {last.type === "stamp" ? `Sello ${last.stamp}` : "Canje"} · {minutes < 1 ? "recién" : `hace ${minutes} min`}
        </p>
      </div>
      <button type="button" disabled={busy} onClick={() => onUndo(last)}
        className={`${heading} h-14 shrink-0 cursor-pointer rounded-2xl border-2 border-[#A79DB3] px-4.5 text-[17px] font-bold tracking-normal disabled:opacity-60`}>
        Deshacer
      </button>
    </div>
  );
}

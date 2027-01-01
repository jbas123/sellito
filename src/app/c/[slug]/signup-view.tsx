"use client";

import { useActionState, useState } from "react";
import { formatPhoneAr, isRequired, STANDARD_KEYS, type FieldErrors, type FormField, type FormValues } from "@/lib/signup/form";
import type { SymbolName } from "@/lib/wallet/symbols";
import { createCard, type SignupState } from "./actions";
import {
  Footer, GoogleWalletButton, headingFont, IconCircle, NotificationSteps, Panel,
  primaryButton, ShopHeader, StampMark, StampsRow,
} from "./parts";

// What the page needs to know about the shop (no customer data).
export type SignupShopView = {
  name: string;
  slug: string;
  symbol: SymbolName;
  stampsRequired: number;
  rewardName: string;
  middleAt: number | null;
  middleName: string | null;
  welcomeStamp: boolean;
  birthdayReward: string | null;
  fields: FormField[];
};

export function SignupView({ shop }: { shop: SignupShopView }) {
  const [state, formAction, pending] = useActionState<SignupState, FormData>(
    createCard.bind(null, shop.slug),
    { step: "form" },
  );
  // "Volver a intentar" / "Probar de nuevo" go back to the form, with what
  // the customer had typed: we remember which result they closed, and the
  // form key makes the form re-draw with their values.
  const [dismissed, setDismissed] = useState<SignupState | null>(null);
  const [formKey, setFormKey] = useState(0);
  const retry = () => { setDismissed(state); setFormKey((k) => k + 1); };
  const showForm = state.step === "form" || state === dismissed || pending;

  const header = <ShopHeader name={shop.name} symbol={shop.symbol} />;

  if (!showForm) {
    if (state.step === "done") return <>{header}<Done shop={shop} state={state} /><Footer /></>;
    if (state.step === "mismatch") return <>{header}<Mismatch attemptsLeft={state.attemptsLeft} onRetry={retry} /><Footer /></>;
    if (state.step === "blocked") return <>{header}<Blocked /><Footer /></>;
    return <>{header}<ErrorScreen onRetry={retry} /><Footer /></>;
  }

  const values = "values" in state ? state.values ?? {} : {};
  const errors = state.step === "form" ? state.errors ?? {} : {};
  return (
    <>
      <SignupHeader shop={shop} />
      <form
        key={formKey}
        action={formAction}
        noValidate
        className="flex flex-col gap-5 px-6 pt-6.5 pb-2"
      >
        {Object.keys(errors).length > 0 && (
          <div role="alert" className="flex items-start gap-3 rounded-[14px] bg-[#FBE4E1] px-4 py-3.5 text-[15px] leading-snug text-[#8C1D15]">
            <AlertIcon />
            <span>{Object.keys(errors).length === 1 ? "Revisá el dato marcado en rojo." : `Revisá los ${Object.keys(errors).length} datos marcados en rojo.`}</span>
          </div>
        )}
        {shop.fields.filter((f) => f.field_type !== "checkbox").map((f) => (
          <Field key={f.field_key} field={f} shop={shop} values={values} errors={errors} />
        ))}
        <div className="flex flex-col gap-3.5 pt-1">
          <Check name="privacy" defaultChecked={values.privacy === "on"} error={errors.privacy}>
            Acepto la{" "}
            <a href={`/c/${shop.slug}/privacidad`} target="_blank" rel="noopener" className="font-bold text-(--brand) underline">política de privacidad</a>
          </Check>
          {shop.fields.filter((f) => f.field_type === "checkbox").map((f) => {
            const name = f.field_key === "marketing_consent" ? f.field_key : `x_${f.field_key}`;
            return (
              <Check key={f.field_key} name={name} defaultChecked={values[name] === "on"} error={errors[name]}>
                {f.label}{!f.required && !/opcional/i.test(f.label) && <span className="text-(--muted)"> (opcional)</span>}
              </Check>
            );
          })}
        </div>
        <button type="submit" disabled={pending} className={`mt-1.5 ${primaryButton}`}>
          {pending ? "Creando tu tarjeta…" : "Crear mi tarjeta"}
        </button>
        <p className="text-[13px] leading-normal text-(--muted)">
          {shop.name} usa tus datos solo para tu tarjeta de sellos. Podés pedir que los borremos cuando quieras.
        </p>
      </form>
      <Footer />
    </>
  );
}

function SignupHeader({ shop }: { shop: SignupShopView }) {
  // Same order as the back of the card: smallest reward first.
  const rewards = shop.middleAt && shop.middleName
    ? `A los ${shop.middleAt} sellos: ${shop.middleName}. A los ${shop.stampsRequired}: ${shop.rewardName}.`
    : `A los ${shop.stampsRequired} sellos: ${shop.rewardName}.`;
  return (
    <ShopHeader name={shop.name} symbol={shop.symbol} big>
      <h1 className={`${headingFont} mt-6.5 text-[34px] leading-[1.08] font-extrabold tracking-[-0.5px] text-(--on-brand)`}>
        Tu tarjeta de sellos, en el celular
      </h1>
      <p className="mt-3 text-base leading-[1.45] text-(--on-brand-soft)">{rewards}</p>
      <div className="mt-5">
        <StampsRow total={shop.stampsRequired} earned={shop.welcomeStamp ? 1 : 0} middleAt={shop.middleAt} symbol={shop.symbol} />
      </div>
      {shop.welcomeStamp && <p className="mt-2.5 text-[15px] font-bold text-(--stamp)">¡El primer sello es de regalo!</p>}
    </ShopHeader>
  );
}

const inputClass = (error?: string) =>
  `h-13 w-full min-w-0 rounded-[14px] bg-white px-4 text-[17px] text-(--ink) placeholder:text-(--muted)/70 ${
    error ? "border-2 border-[#B3261E]" : "border-[1.5px] border-(--line)"}`;

function Field({ field, shop, values, errors }: {
  field: FormField; shop: SignupShopView; values: FormValues; errors: FieldErrors;
}) {
  // "(opcional)" after optional fields, unless the shop already wrote it.
  const optional = !isRequired(field) && !/opcional/i.test(field.label) &&
    <span className="font-normal text-(--muted)"> (opcional)</span>;
  const label = "text-[15px] font-medium";

  if (field.field_key === "phone") {
    return (
      <div className="flex flex-col gap-1.5">
        <label htmlFor="phone" className={label}>{field.label}</label>
        <div className="flex gap-2">
          <span className="flex h-13 shrink-0 items-center rounded-[14px] whitespace-nowrap border-[1.5px] border-(--line) bg-(--field) px-3.5 text-[17px]">+54 9</span>
          <PhoneInput initial={values.phone ?? ""} invalid={!!errors.phone} className={inputClass(errors.phone)} />
        </div>
        <Help id="phone-help" error={errors.phone}>Con tu WhatsApp y tu fecha de nacimiento recuperás tu tarjeta si cambiás de teléfono.</Help>
      </div>
    );
  }

  if (field.field_key === "birth_date") {
    const parts = [
      { name: "birth_day", label: "Día", auto: "bday-day", flex: "flex-1" },
      { name: "birth_month", label: "Mes", auto: "bday-month", flex: "flex-1" },
      { name: "birth_year", label: "Año", auto: "bday-year", flex: "flex-[1.4]" },
    ];
    return (
      <fieldset className="flex flex-col gap-1.5" aria-describedby="birth-help">
        <legend className={`${label} mb-1.5`}>{field.label}</legend>
        <div className="flex gap-2">
          {parts.map((p) => (
            <input key={p.name} name={p.name} aria-label={p.label} placeholder={p.label} inputMode="numeric" autoComplete={p.auto}
              maxLength={p.name === "birth_year" ? 4 : 2} defaultValue={values[p.name]} aria-invalid={!!errors.birth_date}
              className={`${inputClass(errors.birth_date)} ${p.flex} text-center`} />
          ))}
        </div>
        <Help id="birth-help" error={errors.birth_date}>
          {shop.birthdayReward ? `En tu cumple te regalamos: ${shop.birthdayReward}.` : "La usamos para recuperar tu tarjeta."}
        </Help>
      </fieldset>
    );
  }

  const standard = STANDARD_KEYS.includes(field.field_key);
  const name = standard ? field.field_key : `x_${field.field_key}`;
  const type = field.field_type === "phone" ? "tel" : field.field_type;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className={label}>{field.label}{optional}</label>
      <input id={name} name={name} type={type} defaultValue={values[name]} aria-invalid={!!errors[name]}
        autoComplete={field.field_key === "name" ? "name" : field.field_key === "email" ? "email" : "off"}
        placeholder={field.field_key === "name" ? "Ej: Sofía" : field.field_key === "email" ? "nombre@gmail.com" : undefined}
        aria-describedby={errors[name] ? `${name}-help` : undefined} className={inputClass(errors[name])} />
      {errors[name] && <Help id={`${name}-help`} error={errors[name]} />}
    </div>
  );
}

// The WhatsApp box: adds the spaces by itself while the customer types.
function PhoneInput({ initial, invalid, className }: { initial: string; invalid: boolean; className: string }) {
  const [value, setValue] = useState(() => formatPhoneAr(initial));
  return (
    <input id="phone" name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="11 2345 6789"
      value={value} onChange={(e) => setValue(formatPhoneAr(e.target.value))}
      aria-invalid={invalid} aria-describedby="phone-help" className={className} />
  );
}

function Help({ id, error, children }: { id: string; error?: string; children?: React.ReactNode }) {
  if (!error && !children) return null;
  return (
    <p id={id} className={`text-sm leading-snug ${error ? "font-medium text-[#B3261E]" : "text-(--muted)"}`}>
      {error ?? children}
    </p>
  );
}

function Check({ name, defaultChecked, error, children }: {
  name: string; defaultChecked: boolean; error?: string; children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex items-start gap-3 text-[15px] leading-snug">
        <input type="checkbox" name={name} defaultChecked={defaultChecked} aria-invalid={!!error}
          className={`mt-px size-5.5 shrink-0 accent-(--brand) ${error ? "outline-2 outline-offset-1 outline-[#B3261E]" : ""}`} />
        <span>{children}</span>
      </label>
      {error && <p className="ml-8.5 text-sm font-medium text-[#B3261E]">{error}</p>}
    </div>
  );
}

// "resent" = they came with the link the shop sent them, not from the form.
export function Done({ shop, state, resent = false }: {
  shop: Pick<SignupShopView, "name" | "symbol" | "stampsRequired">;
  state: Extract<SignupState, { step: "done" }>;
  resent?: boolean;
}) {
  return (
    <main className="flex flex-col gap-7 px-6 pt-8">
      <div className="flex flex-col items-center text-center">
        {state.returning ? (
          <IconCircle><WalletCheckIcon /></IconCircle>
        ) : (
          <StampMark symbol={shop.symbol} size={104} strokeWidth={2.2} label="Tu primer sello" />
        )}
        <h1 className={`${headingFont} mt-4.5 text-[32px] leading-[1.1] font-extrabold tracking-[-0.5px]`}>
          {resent ? "Acá está tu tarjeta" : state.returning ? "Ya tenés tarjeta" : state.firstName ? `¡Listo, ${state.firstName}!` : "¡Listo!"}
        </h1>
        <p className="mt-2.5 text-[17px] leading-[1.45] text-(--muted)">
          {state.returning
            ? resent ? `Es tu tarjeta de ${shop.name}.${state.iphone ? "" : " Guardala y seguí sumando sellos."}`
              : state.iphone ? `Encontramos tu tarjeta de ${shop.name}.` : `Encontramos tu tarjeta de ${shop.name}. Volvé a agregarla y seguí sumando sellos.`
            : state.stamps > 0
              ? <>Tu tarjeta ya tiene <strong className="text-(--ink)">{state.stamps === 1 ? "1 sello de regalo" : `${state.stamps} sellos`}</strong>.{!state.iphone && " Guardala en Google Wallet para tenerla siempre a mano."}</>
              : state.iphone ? "Ya te sumamos." : "Guardala en Google Wallet para tenerla siempre a mano."}
        </p>
      </div>

      {state.returning && (
        <div className="flex flex-col items-center gap-2 overflow-hidden rounded-[18px] bg-(--brand) pb-4">
          {/* The same picture as the wallet card (its edge is the card color, so it blends in). */}
          {/* eslint-disable-next-line @next/next/no-img-element -- generated PNG, already the right size */}
          <img src={state.stampsImage} width={1032} height={336} alt={`${state.stamps} de ${shop.stampsRequired} sellos`}
            className="h-auto w-full" />
          <p className="px-4 text-center text-[15px] text-(--on-brand)">
            <strong>{state.stamps} de {shop.stampsRequired} sellos</strong> · {state.nextReward.label}: {state.nextReward.value}
          </p>
        </div>
      )}

      {state.iphone ? (
        <IphoneSoon />
      ) : state.googleLink ? (
        <div className="flex flex-col gap-7">
          <div className="flex flex-col items-center gap-3">
            <GoogleWalletButton href={state.googleLink} />
            <p className="text-center text-sm text-(--muted)">En cada visita, mostrala en caja para sumar tu sello.</p>
          </div>
          {!state.returning && <NotificationSteps />}
        </div>
      ) : (
        <Panel>
          <p className="text-[15px] leading-normal">
            <strong>Tus datos quedaron guardados</strong>, pero no pudimos preparar tu tarjeta de Google Wallet. Probá en un rato:
            volvé a escanear el QR del local con el mismo WhatsApp y fecha de nacimiento.
          </p>
        </Panel>
      )}
    </main>
  );
}

function IphoneSoon() {
  return (
    <div className="flex flex-col gap-3.5">
      <Panel className="flex flex-col gap-2.5">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-(--soft) text-(--brand)">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" /><path d="M11 18.5h2" />
            </svg>
          </div>
          <h2 className={`${headingFont} text-[19px] leading-tight font-bold`}>Tu tarjeta para iPhone llega pronto</h2>
        </div>
        <p className="text-[15px] leading-normal text-(--muted)">
          Cuando esté lista, volvé a escanear el QR del local y la sumás a Apple Wallet con todos tus sellos.
        </p>
      </Panel>
      <section className="flex items-start gap-3 rounded-[18px] bg-(--field) px-5 py-4.5">
        <InfoIcon />
        <p className="text-[15px] leading-normal"><strong>Mientras tanto</strong>, en caja te buscan por tu nombre o tu WhatsApp y te suman los sellos igual.</p>
      </section>
    </div>
  );
}

function Mismatch({ attemptsLeft, onRetry }: { attemptsLeft: number; onRetry: () => void }) {
  return (
    <main className="flex flex-col items-center px-6 pt-10 text-center">
      <IconCircle><PhoneQuestionIcon /></IconCircle>
      <h1 className={`${headingFont} mt-5 text-[30px] leading-[1.12] font-extrabold tracking-[-0.5px]`}>Ese WhatsApp ya está registrado</h1>
      {attemptsLeft > 0 ? (
        <>
          <p className="mt-3 text-[17px] leading-[1.45]">Para recuperar tu tarjeta, poné la misma fecha de nacimiento que usaste al anotarte.</p>
          <button type="button" onClick={onRetry} className={`mt-5 ${primaryButton}`}>Volver a intentar</button>
          <p className="mt-3 text-[15px] text-(--muted)">{attemptsLeft === 1 ? "Te queda 1 intento." : `Te quedan ${attemptsLeft} intentos.`}</p>
        </>
      ) : (
        <p className="mt-3 text-[17px] leading-[1.45]">La fecha de nacimiento no coincide. Por seguridad, vas a poder probar de nuevo en 15 minutos.</p>
      )}
      <Panel className="mt-5 w-full text-left">
        <h2 className={`${headingFont} text-[19px] font-bold`}>{attemptsLeft > 0 ? "¿Preferís hacerlo después?" : "Cómo recuperarla"}</h2>
        <p className="mt-1.5 text-[15px] leading-normal text-(--muted)">
          Volvé a escanear el QR del mostrador con tu WhatsApp y tu fecha de nacimiento. Te va a aparecer “Ya tenés tarjeta” y la guardás de nuevo, con tus sellos.
        </p>
      </Panel>
      <ForgotDate />
    </main>
  );
}

function Blocked() {
  return (
    <main className="flex flex-col items-center px-6 pt-14 text-center">
      <IconCircle><ClockIcon /></IconCircle>
      <h1 className={`${headingFont} mt-5 text-[32px] leading-[1.1] font-extrabold tracking-[-0.5px]`}>Demasiados intentos</h1>
      <p className="mt-3 text-[17px] leading-[1.45]">
        Por seguridad, esperá 15 minutos. Después volvé a escanear el QR del mostrador con tu WhatsApp y tu fecha de nacimiento.
      </p>
      <Panel className="mt-6.5 w-full text-left">
        <h2 className={`${headingFont} text-[19px] font-bold`}>Tus sellos están guardados</h2>
        <p className="mt-1.5 text-[15px] leading-normal text-(--muted)">Mientras tanto, en caja te buscan por tu nombre y te suman los sellos igual.</p>
      </Panel>
      <ForgotDate />
    </main>
  );
}

function ForgotDate() {
  return <p className="mt-4 text-[15px] leading-normal text-(--muted)">¿No te acordás qué fecha pusiste? Hablá con el dueño del local.</p>;
}

function ErrorScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="flex flex-col items-center px-6 pt-14 text-center">
      <IconCircle tone="error"><NoSignalIcon /></IconCircle>
      <h1 className={`${headingFont} mt-5 text-[32px] leading-[1.1] font-extrabold tracking-[-0.5px]`}>Algo salió mal</h1>
      <p className="mt-3 text-[17px] leading-[1.45] text-(--muted)">No pudimos crear tu tarjeta. Revisá tu conexión y probá de nuevo. Tus datos siguen cargados.</p>
      <button type="button" onClick={onRetry} className={`mt-7 ${primaryButton}`}>Probar de nuevo</button>
      <p className="mt-3.5 text-sm text-(--muted)">Si sigue sin andar, pedí ayuda en caja.</p>
    </main>
  );
}

const iconProps = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
function AlertIcon() {
  return <svg width="22" height="22" viewBox="0 0 24 24" strokeWidth="2" className="shrink-0" {...iconProps}><circle cx="12" cy="12" r="9.5" /><path d="M12 7.5v5.5M12 16.5v.01" /></svg>;
}
function InfoIcon() {
  return <svg width="22" height="22" viewBox="0 0 24 24" strokeWidth="2" className="mt-px shrink-0 text-(--brand)" {...iconProps}><circle cx="12" cy="12" r="9.5" /><path d="M12 11v5.5M12 7.5v.01" /></svg>;
}
function WalletCheckIcon() {
  return <svg width="44" height="44" viewBox="0 0 24 24" strokeWidth="1.8" {...iconProps}><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10h18" /><path d="M8.5 14.5l2 2 4-4" /></svg>;
}
function PhoneQuestionIcon() {
  return <svg width="42" height="42" viewBox="0 0 24 24" strokeWidth="1.8" {...iconProps}><rect x="6.5" y="2.5" width="11" height="19" rx="2.5" /><path d="M11 18.5h2" /><path d="M10 9.5a2 2 0 1 1 2.8 1.8c-.5.3-.8.7-.8 1.2v.5M12 15v.01" /></svg>;
}
function ClockIcon() {
  return <svg width="42" height="42" viewBox="0 0 24 24" strokeWidth="1.8" {...iconProps}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9.5 2.5h5" /></svg>;
}
function NoSignalIcon() {
  return <svg width="42" height="42" viewBox="0 0 24 24" strokeWidth="1.8" {...iconProps}><path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0M12 19.5v.01" /><path d="M3 3l18 18" /></svg>;
}

// Dates as the shop reads them: always in Buenos Aires time.

const TIME_ZONE = "America/Argentina/Buenos_Aires";
const DAY_MS = 86_400_000;

const format = (at: Date, options: Intl.DateTimeFormatOptions, locale = "es-AR") =>
  new Intl.DateTimeFormat(locale, { timeZone: TIME_ZONE, ...options }).format(at);

// "2026-12-31": to know if two moments are the same day.
export const dayKey = (at: Date) => format(at, { year: "numeric", month: "2-digit", day: "2-digit" }, "en-CA");

// "11:42"
export const hourText = (at: string) => format(new Date(at), { hour: "numeric", minute: "2-digit", hour12: false });

// "31/12/2026"
export const dateText = (at: string) =>
  format(new Date(at), { day: "2-digit", month: "2-digit", year: "numeric" });

// "31/12", or "31/12/2025" when it's from another year.
function shortDate(at: Date): string {
  const sameYear = dayKey(at).slice(0, 4) === dayKey(new Date()).slice(0, 4);
  return format(at, { day: "2-digit", month: "2-digit", ...(!sameYear && { year: "numeric" }) });
}

function near(at: Date): "Hoy" | "Ayer" | null {
  const key = dayKey(at);
  if (key === dayKey(new Date())) return "Hoy";
  if (key === dayKey(new Date(Date.now() - DAY_MS))) return "Ayer";
  return null;
}

// "hoy", "ayer", "el 29/12": goes after "vino" or "se sumó".
export function visitText(at: string): string {
  const date = new Date(at);
  return near(date)?.toLowerCase() ?? `el ${shortDate(date)}`;
}

// "Hoy, 11:42" / "Ayer, 18:05" / "mar 29/12, 17:48"
export function momentText(at: string): string {
  const date = new Date(at);
  const day = near(date) ?? `${format(date, { weekday: "short" }).replace(".", "")} ${shortDate(date)}`;
  return `${day}, ${hourText(at)}`;
}

// "Hoy, jueves 31/12" / "Martes 29/12": the title of a day in the history.
export function dayTitle(at: string): string {
  const date = new Date(at);
  const text = `${format(date, { weekday: "long" })} ${shortDate(date)}`;
  const word = near(date);
  return word ? `${word}, ${text}` : text.charAt(0).toUpperCase() + text.slice(1);
}

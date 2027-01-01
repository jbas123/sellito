// Reads and checks the signup form. Used by the server action, so the
// checks can't be skipped from the phone. All messages in Spanish (AR).

// One field of the shop's form, as saved in the form_fields table.
export type FormField = {
  field_key: string;
  label: string;
  field_type: "text" | "phone" | "email" | "date" | "checkbox";
  required: boolean;
};

// The fields every form has. Name, WhatsApp and birth date are always
// required: WhatsApp + birth date is how a customer gets their card back.
export const STANDARD_KEYS = ["name", "phone", "birth_date", "email", "marketing_consent"];
const ALWAYS_REQUIRED = ["name", "phone", "birth_date"];

export const isRequired = (f: FormField) => f.required || ALWAYS_REQUIRED.includes(f.field_key);

// What the customer typed, sent back to the form when something is wrong
// so they don't have to type it all again.
export type FormValues = Record<string, string>;
export type FieldErrors = Record<string, string>;

export type CleanSignup = {
  name: string;
  phone: string;        // +549 and 10 digits, e.g. +5491123456789
  birthDate: string;    // YYYY-MM-DD
  email: string | null;
  marketing: boolean;
  extra: Record<string, string | boolean>; // the shop's own extra fields
};

// "11 2345-6789", "011 2345 6789", "+54 9 11 2345 6789" → "+5491123456789".
// Argentina only: area code without the 0, then the number (10 digits).
export function normalizePhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("54")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("9")) digits = digits.slice(1);
  if (digits.startsWith("0")) digits = digits.slice(1);
  return digits.length === 10 ? `+549${digits}` : null;
}

// Argentine area codes with 3 digits (all the others outside "11" have 4).
const AREA_CODES_3 = new Set([
  "220", "221", "223", "230", "236", "237", "249", "260", "261", "263", "264", "266", "280", "291", "297", "299",
  "336", "341", "342", "343", "345", "348", "351", "353", "358", "362", "364", "370", "376", "379", "380", "381",
  "383", "385", "387", "388",
]);

// Formats the WhatsApp while it's typed, only to make it easier to read:
// "1125940200" → "11 2594 0200", "3512345678" → "351 234 5678",
// "2944123456" → "2944 12 3456". The server only looks at the digits.
export function formatPhoneAr(typed: string): string {
  let d = typed.replace(/\D/g, "");
  // Pasted with the country code ("+54 9 11 2594 0200"): keep the last part.
  if (d.length > 10 && d.startsWith("549")) d = d.slice(3);
  else if (d.length > 10 && d.startsWith("54")) d = d.slice(2);
  if (d.startsWith("0")) d = d.slice(1); // "011…" → "11…"
  d = d.slice(0, 10);
  const area = d.startsWith("11") ? 2 : AREA_CODES_3.has(d.slice(0, 3)) ? 3 : 4;
  const middle = area === 2 ? 4 : area === 3 ? 3 : 2;
  return [d.slice(0, area), d.slice(area, area + middle), d.slice(area + middle)].filter(Boolean).join(" ");
}

// Day, month and year boxes → "1994-03-15", or an error message.
export function parseBirthDate(day: string, month: string, year: string): string | { error: string } {
  if (!day.trim() || !month.trim() || !year.trim()) return { error: "Completá el día, el mes y el año." };
  const d = Number(day), m = Number(month), y = Number(year);
  const thisYear = new Date().getFullYear();
  if (!Number.isInteger(y) || y < 1900 || y > thisYear) return { error: "Revisá el año: van los 4 números (ej: 1994)." };
  const date = new Date(Date.UTC(y, m - 1, d));
  if (!Number.isInteger(d) || !Number.isInteger(m) || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return { error: "Esa fecha no existe. Revisá el día y el mes." };
  }
  if (date.getTime() > Date.now()) return { error: "Esa fecha todavía no llegó. Revisá el año." };
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function readSignupForm(formData: FormData, fields: FormField[]) {
  const get = (key: string) => String(formData.get(key) ?? "").trim();
  const checked = (key: string) => formData.get(key) === "on";

  const values: FormValues = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !key.startsWith("$")) values[key] = value;
  }

  const errors: FieldErrors = {};
  const keys = new Set(fields.map((f) => f.field_key));

  const name = get("name").replace(/\s+/g, " ");
  if (!name) errors.name = "Contanos tu nombre.";
  else if (name.length > 60) errors.name = "Tu nombre es muy largo (máximo 60 letras).";

  const rawPhone = get("phone");
  const phone = normalizePhone(rawPhone);
  if (!rawPhone) errors.phone = "Contanos tu WhatsApp.";
  else if (!phone) errors.phone = "Revisá el número: son 10 números, con el código de área sin el 0 (ej: 11 2345 6789).";

  const birth = parseBirthDate(get("birth_day"), get("birth_month"), get("birth_year"));
  if (typeof birth !== "string") errors.birth_date = birth.error;

  let email: string | null = null;
  if (keys.has("email")) {
    const raw = get("email").toLowerCase();
    const field = fields.find((f) => f.field_key === "email")!;
    if (!raw && isRequired(field)) errors.email = "Contanos tu email.";
    else if (raw && (raw.length > 120 || !EMAIL.test(raw))) errors.email = "Revisá tu email (ej: nombre@gmail.com).";
    else email = raw || null;
  }

  if (!checked("privacy")) errors.privacy = "Para crear tu tarjeta, aceptá la política de privacidad.";

  // The shop's own extra fields.
  const extra: Record<string, string | boolean> = {};
  for (const f of fields) {
    if (STANDARD_KEYS.includes(f.field_key)) continue;
    if (f.field_type === "checkbox") {
      extra[f.field_key] = checked(`x_${f.field_key}`);
      continue;
    }
    const value = get(`x_${f.field_key}`).slice(0, 200);
    if (!value && f.required) errors[`x_${f.field_key}`] = "Completá este dato.";
    else if (value) extra[f.field_key] = value;
  }

  if (Object.keys(errors).length > 0) return { ok: false as const, values, errors };

  const clean: CleanSignup = {
    name,
    phone: phone!,
    birthDate: birth as string,
    email,
    marketing: keys.has("marketing_consent") && checked("marketing_consent"),
    extra,
  };
  return { ok: true as const, values, clean };
}

"use server";

import { after } from "next/server";
import { codeProblem, done, FAILED, type FormState } from "@/lib/panel/actions";
import { getPanel, isId, loadCustomer, loadCustomers } from "@/lib/panel/data";
import { customerRow, REASONS } from "@/lib/panel/texts";
import { EMAIL, normalizePhone, parseBirthDate } from "@/lib/signup/form";
import { retireGoogleCard, updateGoogleCard } from "@/lib/wallet/google/update-card";
import type { CustomerRows } from "./customer-list";

// What the owner does with a customer. Each database function checks by
// itself that the logged-in person owns that customer's shop.

export async function searchCustomers(query: string, limit: number): Promise<CustomerRows> {
  const { shop } = await getPanel();
  const { total, people } = await loadCustomers(String(query).slice(0, 80), Math.min(Number(limit) || 20, 500));
  return { total, rows: people.map((c) => customerRow(shop.program, c)) };
}

const GONE = "Este cliente ya no está en tu lista.";

export type EditValues = Record<"name" | "phone" | "day" | "month" | "year" | "email", string>;
export type EditState = { values?: EditValues; errors?: Partial<Record<"name" | "phone" | "birth" | "email" | "form", string>> };

export async function updateCustomer(id: string, _prev: EditState, form: FormData): Promise<EditState> {
  const get = (key: string) => String(form.get(key) ?? "").trim();
  const values: EditValues = {
    name: get("name").replace(/\s+/g, " "), phone: get("phone"), email: get("email").toLowerCase(),
    day: get("day"), month: get("month"), year: get("year"),
  };
  const errors: EditState["errors"] = {};

  const customer = isId(id) ? await loadCustomer(id) : null;
  if (!customer) return { values, errors: { form: GONE } };

  if (!values.name) errors.name = "Falta el nombre.";
  else if (values.name.length > 60) errors.name = "El nombre es muy largo (máximo 60 letras).";

  const phone = normalizePhone(values.phone);
  if (!phone) errors.phone = "Revisá el número: son 10 números, con el código de área sin el 0 (ej: 11 2345 6789).";

  // A customer without a birth date can stay without it.
  let birth: string | null = null;
  if (values.day || values.month || values.year || customer.birthDate) {
    const parsed = parseBirthDate(values.day, values.month, values.year);
    if (typeof parsed === "string") birth = parsed;
    else errors.birth = parsed.error;
  }
  if (values.email && (values.email.length > 120 || !EMAIL.test(values.email))) errors.email = "Revisá el email (ej: nombre@gmail.com).";
  if (Object.keys(errors).length > 0) return { values, errors };

  const { db } = await getPanel();
  const { data, error } = await db.rpc("panel_update_customer", {
    p_customer_id: id, p_name: values.name, p_phone: phone, p_birth_date: birth, p_email: values.email,
  });
  if (error) {
    console.error("Panel: no se pudo editar un cliente:", error.message);
    return { values, errors: { form: FAILED } };
  }
  if (data.status === "not_found") return { values, errors: { form: GONE } };
  if (data.status === "phone_taken") {
    const stamps = data.stamps === 1 ? "1 sello" : `${data.stamps} sellos`;
    return {
      values,
      errors: {
        phone: data.sameName
          ? `Ese WhatsApp ya es de otra tarjeta de ${data.name}, con ${stamps}. Borrá esa y probá de nuevo.`
          : `Ese WhatsApp ya es de ${data.name}.`,
      },
    };
  }
  done(`/panel/clientes/${id}?aviso=guardado`);
}

export type ActionState = { error?: string };

export async function turnOffPromos(id: string): Promise<ActionState> {
  const { db } = await getPanel();
  const { data, error } = isId(id) ? await db.rpc("panel_promos_off", { p_customer_id: id }) : { data: false, error: null };
  if (error) console.error("Panel: no se pudieron apagar las promos:", error.message);
  if (error) return { error: FAILED };
  if (!data) return { error: GONE };
  done(`/panel/clientes/${id}?aviso=promos`);
}

export async function forgetCustomer(id: string): Promise<ActionState> {
  const { db } = await getPanel();
  const { data, error } = isId(id) ? await db.rpc("panel_forget_customer", { p_customer_id: id }) : { data: null, error: null };
  if (error) console.error("Panel: no se pudo borrar un cliente:", error.message);
  if (error) return { error: FAILED };
  if (!data) return { error: GONE };
  // Their wallet card stops working. After answering, so the owner doesn't wait.
  after(() => Promise.all((data as string[]).map(retireGoogleCard)));
  done("/panel/clientes?aviso=borrado");
}

// Adds or removes stamps: from how many the owner saw, to how many it
// should have. Asks for the owner's code.
export async function adjustStamps(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const [from, to] = [Number(form.get("from")), Number(form.get("to"))];
  const reason = String(form.get("reason") ?? "");
  const { db, shop } = await getPanel();
  const inRange = (n: number) => Number.isInteger(n) && n >= 0 && n <= shop.program.stamps_required;
  if (!isId(id) || !inRange(from) || !inRange(to) || from === to) return { errors: { form: FAILED } };

  const { data, error } = await db.rpc("panel_adjust_stamps", {
    p_customer_id: id, p_from: from, p_to: to, p_reason: reason in REASONS ? reason : null, p_code: String(form.get("code") ?? ""),
  });
  if (error) {
    console.error("Panel: no se pudieron ajustar los sellos:", error.message);
    return { errors: { form: FAILED } };
  }
  const problem = codeProblem(data);
  if (problem) return { errors: { code: problem } };
  if (data.status === "not_found") return { errors: { form: GONE } };
  // Someone added a stamp meanwhile: back to the customer, to look again.
  if (data.status === "changed") done(`/panel/clientes/${id}?aviso=cambio`);
  after(() => updateGoogleCard(data.cardId, to > from ? "adjusted" : "undone"));
  done(`/panel/clientes/${id}?aviso=ajuste`);
}

// Undoes a redeem after the scanner's 5 minutes. Asks for the owner's code.
export async function undoRedeem(id: string, eventId: string, _prev: FormState, form: FormData): Promise<FormState> {
  if (!isId(id) || !isId(eventId)) return { errors: { form: FAILED } };
  const { db } = await getPanel();
  const { data, error } = await db.rpc("panel_undo_redeem", { p_event_id: eventId, p_code: String(form.get("code") ?? "") });
  if (error) {
    console.error("Panel: no se pudo deshacer un canje:", error.message);
    return { errors: { form: FAILED } };
  }
  const problem = codeProblem(data);
  if (problem) return { errors: { code: problem } };
  if (data.status !== "ok") done(`/panel/clientes/${id}?aviso=tarde`);
  after(() => updateGoogleCard(data.cardId, "undone"));
  done(`/panel/clientes/${id}?aviso=canje`);
}

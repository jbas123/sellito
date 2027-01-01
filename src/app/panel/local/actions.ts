"use server";

import { createClient as createPlainClient } from "@supabase/supabase-js";
import { after } from "next/server";
import type { ActionState } from "../clientes/actions";
import { codeProblem, done, FAILED, type FormState } from "@/lib/panel/actions";
import { getPanel, isId } from "@/lib/panel/data";
import { BIRTHDAY_NAME_MAX_LENGTH } from "@/lib/rewards";
import { createAdminClient } from "@/lib/supabase/admin";
import { updateGoogleClass } from "@/lib/wallet/google/loyalty-class";
import { codeReturn } from "./code-return";

// What the owner does in "Mi local". Each database function checks by
// itself that the logged-in person owns the shop, and their code.

const FOUR_NUMBERS = /^\d{4}$/;
const get = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const cleanName = (form: FormData) => get(form, "name").replace(/\s+/g, " ");

function nameProblem(name: string): string | undefined {
  if (!name) return "Falta el nombre.";
  if (name.length > 30) return "El nombre es muy largo (máximo 30 letras).";
}

type Answer = { status: string; name?: string; active?: boolean; attemptsLeft?: number };

// Calls the database and turns its answer into what the form shows.
// Null = done.
async function call(name: string, args: Record<string, unknown>): Promise<FormState["errors"] | null> {
  const { db } = await getPanel();
  const { data, error } = await db.rpc(name, args);
  if (error) {
    console.error(`Panel: falló ${name}:`, error.message);
    return { form: FAILED };
  }
  const answer = data as Answer;
  const code = codeProblem(answer);
  if (code) return { code };
  if (answer.status === "name_taken") {
    return {
      name: answer.active
        ? `Ya hay un empleado que se llama ${answer.name}. Poné algo que los distinga (ej: ${answer.name} B.).`
        : `${answer.name} ya está en tu lista, en Apagados. Desde ahí lo podés prender de nuevo.`,
    };
  }
  return answer.status === "ok" ? null : { form: "Ese empleado ya no está en tu lista." };
}

export async function addStaff(_prev: FormState, form: FormData): Promise<FormState> {
  const values = { name: cleanName(form) };
  const pin = get(form, "pin");
  const errors: FormState["errors"] = {};
  const wrongName = nameProblem(values.name);
  if (wrongName) errors.name = wrongName;
  if (!FOUR_NUMBERS.test(pin)) errors.pin = "El PIN tiene que ser de 4 números.";
  if (Object.keys(errors).length > 0) return { values, errors };

  const { shop } = await getPanel();
  const problems = await call("panel_add_staff", {
    p_shop_id: shop.id, p_name: values.name, p_pin: pin, p_code: get(form, "code"),
  });
  if (problems) return { values, errors: problems };
  done("/panel/local/empleados?aviso=empleado");
}

export async function renameStaff(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const values = { name: cleanName(form) };
  const wrongName = nameProblem(values.name);
  if (wrongName) return { values, errors: { name: wrongName } };
  const problems = isId(id) ? await call("panel_rename_staff", { p_staff_id: id, p_name: values.name }) : { form: FAILED };
  if (problems) return { values, errors: problems };
  done(`/panel/local/empleados/${id}?aviso=guardado`);
}

export async function setPin(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const pin = get(form, "pin");
  if (!FOUR_NUMBERS.test(pin)) return { errors: { pin: "El PIN tiene que ser de 4 números." } };
  const problems = isId(id) ? await call("panel_set_pin", { p_staff_id: id, p_pin: pin, p_code: get(form, "code") }) : { form: FAILED };
  if (problems) return { errors: problems };
  done(`/panel/local/empleados/${id}?aviso=pin`);
}

export async function turnStaffOn(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const problems = isId(id) ? await call("panel_staff_on", { p_staff_id: id, p_code: get(form, "code") }) : { form: FAILED };
  if (problems) return { errors: problems };
  done(`/panel/local/empleados/${id}?aviso=empleado`);
}

export async function turnStaffOff(id: string): Promise<ActionState> {
  const { db } = await getPanel();
  const { data, error } = isId(id) ? await db.rpc("panel_staff_off", { p_staff_id: id }) : { data: false, error: null };
  if (error) console.error("Panel: no se pudo apagar un empleado:", error.message);
  if (error || !data) return { error: FAILED };
  done(`/panel/local/empleados/${id}?aviso=apagado`);
}

export async function disconnectPhone(id: string): Promise<ActionState> {
  const { db } = await getPanel();
  const { error } = isId(id) ? await db.rpc("panel_disconnect_phone", { p_phone_id: id }) : { error: null };
  if (error) {
    console.error("Panel: no se pudo desconectar un celular:", error.message);
    return { error: FAILED };
  }
  done("/panel/local/celulares?aviso=desconectado"); // also if it already was
}

export async function saveBirthday(_prev: FormState, form: FormData): Promise<FormState> {
  const mode = get(form, "mode");
  const product = get(form, "product").replace(/\s+/g, " ");
  const values = { mode, product };
  if (!["product", "surprise", "none"].includes(mode)) return { values, errors: { form: FAILED } };
  if (mode === "product" && (!product || product.length > BIRTHDAY_NAME_MAX_LENGTH)) {
    return { values, errors: { product: product ? `Es muy largo (máximo ${BIRTHDAY_NAME_MAX_LENGTH} letras).` : "Falta qué se lleva." } };
  }

  const { db, shop } = await getPanel();
  const { data, error } = await db.rpc("panel_set_birthday", { p_shop_id: shop.id, p_mode: mode, p_product: mode === "product" ? product : null });
  if (error) console.error("Panel: no se pudo guardar el regalo de cumpleaños:", error.message);
  if (error || !data) return { values, errors: { form: FAILED } };
  // The back of the cards says it too.
  after(() => updateGoogleClass(shop.slug));
  done("/panel/local/cumple?aviso=guardado");
}

// Chooses or changes the owner's code. It asks for the password of their
// account, so someone at an open panel can't choose their own code.
export async function saveOwnerCode(returnTo: string, _prev: FormState, form: FormData): Promise<FormState> {
  const code = get(form, "code");
  const password = String(form.get("account_password") ?? "");
  const errors: FormState["errors"] = {};
  if (!FOUR_NUMBERS.test(code)) errors.code = "El código tiene que ser de 4 números.";
  if (!password) errors.password = "Falta tu contraseña.";
  if (Object.keys(errors).length > 0) return { errors };

  const { db, shop } = await getPanel();
  const { data: auth } = await db.auth.getClaims();
  const user = auth?.claims;
  if (!user?.email) return { errors: { form: FAILED } };

  // A login that is not saved anywhere: only to check the password.
  const plain = createPlainClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { data: login, error: loginError } = await plain.auth.signInWithPassword({ email: user.email, password });
  if (loginError) {
    if (loginError.code === "invalid_credentials") return { errors: { password: "Esa no es tu contraseña de Sellito." } };
    if (loginError.status === 429) return { errors: { password: "Demasiados intentos. Esperá unos minutos y probá de nuevo." } };
    return { errors: { form: FAILED } };
  }
  await plain.auth.signOut({ scope: "local" });
  if (login.user.id !== user.sub) return { errors: { form: FAILED } };

  const { data, error } = await createAdminClient().rpc("set_owner_code", { p_shop_id: shop.id, p_user_id: user.sub, p_code: code });
  if (error) console.error("Panel: no se pudo guardar el código del dueño:", error.message);
  if (error || !data) return { errors: { form: FAILED } };
  done(`${codeReturn(returnTo)}?aviso=codigo`);
}

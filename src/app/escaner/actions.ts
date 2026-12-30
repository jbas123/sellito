"use server";

import { createClient as createPlainClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { connectDevice } from "@/lib/scanner/device";
import { createClient } from "@/lib/supabase/server";

export type ConnectState = { error?: string; email?: string };

// The owner logs in once on the shop's phone.
export async function connectPhone(_prev: ConnectState, formData: FormData): Promise<ConnectState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Completá el email y la contraseña.", email };

  // A login that is not saved anywhere: only to check who this is.
  const supabase = createPlainClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { data: login, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "El email o la contraseña no coinciden. Fijate y probá de nuevo.", email };

  const { data: shops, error: readError } = await supabase
    .from("staff")
    .select("shop_id, shops!inner(locations(id))")
    .eq("user_id", login.user.id)
    .eq("role", "owner")
    .eq("active", true);
  await supabase.auth.signOut({ scope: "local" });

  if (readError) return { error: "No pudimos leer tu comercio. Probá de nuevo.", email };
  if (shops.length === 0) return { error: "Para conectar el celular hace falta el usuario del dueño.", email };
  if (shops.length > 1) return { error: "Este usuario tiene más de un comercio y todavía no se puede elegir acá.", email };

  const { shop_id, shops: shop } = shops[0];
  const locations = (shop as unknown as { locations: { id: string }[] }).locations;
  try {
    // With one branch we already know which one; with more, the phone asks.
    await connectDevice(shop_id, locations.length === 1 ? locations[0].id : null);
  } catch (e) {
    console.error("Escáner:", (e as Error).message);
    return { error: "No pudimos conectar el celular. Probá de nuevo.", email };
  }

  // If the panel was open in this browser, close it: from now on this
  // phone is used by the employees.
  await (await createClient()).auth.signOut({ scope: "local" });
  redirect("/escaner");
}

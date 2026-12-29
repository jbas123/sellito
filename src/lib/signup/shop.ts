import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadWalletShop, type WalletShop } from "@/lib/wallet/shop-data";
import type { FormField } from "./form";

// Everything the public signup page needs: the shop's look and rules
// (the same data as the wallet card) plus its form fields.
// Only shop data, never customer data: this page is public.

export type SignupShop = WalletShop & { fields: FormField[] };

export async function loadSignupShop(slug: string): Promise<SignupShop | null> {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  const shop = await loadWalletShop(slug);
  if (!shop) return null;

  const { data, error } = await createAdminClient()
    .from("form_fields")
    .select("field_key, label, field_type, required, position, shops!inner(slug)")
    .eq("shops.slug", slug)
    .eq("enabled", true)
    .order("position");
  if (error) throw new Error(`No pudimos leer el formulario de ${slug}: ${error.message}`);

  const fields: FormField[] = data.map((f) => ({
    field_key: f.field_key,
    label: f.label,
    field_type: f.field_type as FormField["field_type"],
    required: f.required,
  }));

  // Name, WhatsApp and birth date are always on the form, even if a shop
  // turned them off by mistake: the signup can't work without them.
  const defaults: FormField[] = [
    { field_key: "name", label: "Tu nombre", field_type: "text", required: true },
    { field_key: "phone", label: "Tu WhatsApp", field_type: "phone", required: true },
    { field_key: "birth_date", label: "Tu fecha de nacimiento", field_type: "date", required: true },
  ];
  for (const [i, d] of defaults.entries()) {
    if (!fields.some((f) => f.field_key === d.field_key)) fields.splice(i, 0, d);
  }

  return { ...shop, fields };
}

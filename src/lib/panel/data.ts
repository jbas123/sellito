import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { SymbolName } from "@/lib/wallet/symbols";

// Everything the owner's panel reads. It always uses the owner's own
// session, so the database (Row Level Security) only gives them their shop.
// The queries are in supabase/migrations/20261231000001_panel.sql.

export type PanelShop = {
  id: string;
  name: string;
  slug: string;
  brand_color: string;
  stamp_color: string;
  card_symbol: SymbolName;
  program: {
    stamps_required: number;
    reward_name: string;
    middle_reward_at: number | null;
    middle_reward_name: string | null;
  };
};

export type PanelEvent = {
  id: string;
  at: string;
  type: "stamp" | "redeem" | "expire";
  source: "qr" | "manual" | null;
  stampsBefore: number | null;
  reward: string | null;
  customerId: string | null; // null = deleted customer
  customer: string;
  staff: string | null;      // null = automatic (welcome stamp, expiry)
  undoneAt: string | null;
};

export type PanelHome = {
  weekStart: string;
  stamps: number;
  stampsLastWeek: number;    // until this same day and time
  rewards: { name: string; count: number }[];
  manual: { staffId: string; name: string; count: number }[];
  customers: number;
  newCustomers: number;
  firstDay: boolean;
};

export type PanelCustomer = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  birthDate: string | null;
  extra: Record<string, string | boolean>;
  createdAt: string;
  marketing: boolean;
  consentAt: string | null;
  stamps: number;
  middleRedeemed: boolean;
  expiresAt: string | null;
  lastVisit: string | null;
};

// Who is logged in, and their shop. Null = they don't own any shop.
// "cache": asked many times on the same page, read only once.
export const findPanel = cache(async () => {
  // Read on every request, never ahead of time.
  await connection();
  const db = await createClient();
  const { data: auth } = await db.auth.getClaims();
  if (!auth?.claims) redirect("/login");

  const { data, error } = await db
    .from("staff")
    .select(
      `created_at, shops!inner(id, name, slug, brand_color, stamp_color, card_symbol,
         programs(stamps_required, reward_name, middle_reward_at, middle_reward_name))`,
    )
    .eq("user_id", auth.claims.sub)
    .eq("role", "owner")
    .eq("active", true)
    .eq("shops.programs.active", true)
    .order("created_at")
    .limit(1);
  if (error) throw new Error(`Panel: no pudimos leer el comercio: ${error.message}`);
  if (data.length === 0) return null;

  const { programs, ...shop } = data[0].shops as unknown as Omit<PanelShop, "program"> & { programs: PanelShop["program"][] };
  if (programs.length === 0) return null;
  return { db, shop: { ...shop, program: programs[0] } as PanelShop };
});

export async function getPanel() {
  return (await findPanel()) ?? redirect("/sin-comercio");
}

// Calls one of the panel's database functions.
async function ask<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { db } = await getPanel();
  const { data, error } = await db.rpc(name, args);
  if (error) throw new Error(`Panel: falló ${name}: ${error.message}`);
  return data as T;
}

export async function loadHome(): Promise<PanelHome> {
  const { shop } = await getPanel();
  return ask("panel_home", { p_shop_id: shop.id });
}

export async function loadEvents(options: {
  kind?: "all" | "manual" | "reward"; customerId?: string; staffId?: string; limit: number;
}): Promise<PanelEvent[]> {
  const { shop } = await getPanel();
  return ask("panel_events", {
    p_shop_id: shop.id,
    p_customer_id: options.customerId ?? null,
    p_kind: options.kind ?? "all",
    p_staff_id: options.staffId ?? null,
    p_limit: options.limit,
  });
}

export async function loadCustomers(query: string, limit: number): Promise<{ total: number; people: PanelCustomer[] }> {
  const { shop } = await getPanel();
  return ask("panel_customers", { p_shop_id: shop.id, p_query: query, p_limit: limit });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isId = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

// Null = it doesn't exist, was deleted, or belongs to another shop.
export const loadCustomer = cache(async (id: string): Promise<PanelCustomer | null> =>
  isId(id) ? ask("panel_customer", { p_customer_id: id }) : null);

// What the shop asks in its form besides the usual, with its titles.
export async function loadExtraLabels(): Promise<Map<string, string>> {
  const { db, shop } = await getPanel();
  const { data, error } = await db.from("form_fields").select("field_key, label").eq("shop_id", shop.id);
  if (error) throw new Error(`Panel: no pudimos leer el formulario: ${error.message}`);
  return new Map(data.map((f) => [f.field_key, f.label]));
}

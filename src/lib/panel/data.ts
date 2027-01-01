import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { SymbolName } from "@/lib/wallet/symbols";

// Everything the owner's panel reads. It always uses the owner's own
// session, so the database (Row Level Security) only gives them their shop.
// The queries are in supabase/migrations/20261231000001_panel.sql
// and 20270101000001_mi_local.sql.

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
    birthday_reward_name: string | null;
    birthday_surprise: boolean;
  };
};

export type PanelEvent = {
  id: string;
  at: string;
  type: "stamp" | "redeem" | "expire" | "adjust";
  source: "qr" | "manual" | null;
  stampsBefore: number | null;
  stampsAfter: number | null;  // only in adjustments, like "reason"
  reason: AdjustReason | null;
  reward: string | null;       // its name
  rewardKind: "middle" | "main" | "birthday" | null;
  customerId: string | null; // null = deleted customer
  customer: string;
  staff: string | null;      // null = automatic (welcome stamp, expiry)
  undoneAt: string | null;
  undoneBy: string | null;   // only when the owner undid it from the panel
  canUndo: boolean;          // a redeem the owner can still undo
};

export type AdjustReason = "staff_error" | "paper_card" | "claim" | "other";

export type PanelHome = {
  weekStart: string;
  stamps: number;
  stampsLastWeek: number;    // until this same day and time
  rewards: { name: string; count: number }[];
  manual: { staffId: string; name: string; count: number }[];
  adjusted: number;          // adjustments of the week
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
         programs(stamps_required, reward_name, middle_reward_at, middle_reward_name,
                  birthday_reward_name, birthday_surprise))`,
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
  kind?: "all" | "manual" | "reward" | "adjust"; customerId?: string; staffId?: string; limit: number;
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

export type PanelStaff = {
  id: string; name: string; active: boolean; hasPin: boolean; shiftSince: string | null;
  stamps: number; manual: number; rewards: number; // this week
};
export type PanelPhone = {
  id: string; name: string | null; location: string | null; usedBy: string | null;
  lastUsedAt: string | null; connectedAt: string;
};

// "Mi local": employees, phones, and if the owner already has a code.
export const loadLocal = cache(async (): Promise<{ hasCode: boolean; staff: PanelStaff[]; phones: PanelPhone[] }> => {
  const { shop } = await getPanel();
  return ask("panel_local", { p_shop_id: shop.id });
});

// What the shop asks in its form besides the usual, with its titles.
export async function loadExtraLabels(): Promise<Map<string, string>> {
  const { db, shop } = await getPanel();
  const { data, error } = await db.from("form_fields").select("field_key, label").eq("shop_id", shop.id);
  if (error) throw new Error(`Panel: no pudimos leer el formulario: ${error.message}`);
  return new Map(data.map((f) => [f.field_key, f.label]));
}

"use server";

import { headers } from "next/headers";
import { nextRewardField } from "@/lib/rewards";
import { readSignupForm, type FieldErrors, type FormValues } from "@/lib/signup/form";
import { attemptKey, clientIp, isApplePhone } from "@/lib/signup/request";
import { loadSignupShop } from "@/lib/signup/shop";
import { createAdminClient } from "@/lib/supabase/admin";
import { prepareGoogleCard } from "@/lib/wallet/google/save-card";
import { designVersion } from "@/lib/wallet/shop-data";

// What the page shows after the customer sends the form.
export type SignupState =
  | { step: "form"; values?: FormValues; errors?: FieldErrors }
  | {
      step: "done";
      returning: boolean;          // true = "Ya tenés tarjeta"
      iphone: boolean;
      firstName: string;
      stamps: number;
      nextReward: { label: string; value: string };
      stampsImage: string;         // the same stamps picture as the wallet card
      googleLink: string | null;   // null on iPhone, or if Google failed
    }
  | { step: "mismatch"; attemptsLeft: number; values: FormValues }
  | { step: "blocked" }
  | { step: "error"; values: FormValues };

type SignupResult = {
  status: "created" | "existing" | "mismatch" | "blocked" | "not_found";
  first_name?: string;
  card_id?: string;
  stamps?: number;
  middle_redeemed?: boolean;
  last_stamp_at?: string | null;
  attempts_left?: number;
};

// Runs on the server when the signup form is sent.
// `slug` comes bound from the page (which shop this is).
export async function createCard(slug: string, _prev: SignupState, formData: FormData): Promise<SignupState> {
  const shop = await loadSignupShop(slug);
  if (!shop) return { step: "error", values: {} };

  const form = readSignupForm(formData, shop.fields);
  if (!form.ok) return { step: "form", values: form.values, errors: form.errors };
  const data = form.clean;

  const requestHeaders = await headers();
  const iphone = isApplePhone(requestHeaders);

  // The whole signup happens in the database, in one step (see the
  // signup_customer function in supabase/migrations/20261228000001_signup.sql).
  const { data: result, error } = await createAdminClient().rpc("signup_customer", {
    p_slug: slug,
    p_name: data.name,
    p_phone: data.phone,
    p_birth_date: data.birthDate,
    p_email: data.email ?? "",
    p_marketing: data.marketing,
    p_extra: data.extra,
    p_phone_key: attemptKey("phone", `${slug}:${data.phone}`),
    p_ip_key: attemptKey("ip", clientIp(requestHeaders)),
  });
  if (error) {
    console.error(`Registro en ${slug}: falló la base de datos:`, error.message);
    return { step: "error", values: form.values };
  }

  const r = result as SignupResult;
  if (r.status === "blocked") return { step: "blocked" };
  if (r.status === "mismatch") return { step: "mismatch", attemptsLeft: r.attempts_left ?? 0, values: form.values };
  if (r.status === "not_found" || !r.card_id) return { step: "error", values: form.values };

  const card = {
    id: r.card_id,
    stamps: r.stamps ?? 0,
    middleRedeemed: r.middle_redeemed ?? false,
    lastStampAt: r.last_stamp_at ? new Date(r.last_stamp_at) : null,
  };

  return {
    step: "done",
    returning: r.status === "existing",
    iphone,
    firstName: r.first_name ?? "",
    stamps: card.stamps,
    nextReward: nextRewardField(shop.program, card.stamps, card.middleRedeemed),
    // Same address as the card's picture, but on this site (relative).
    stampsImage: `/api/wallet/stamps/${shop.slug}/${card.stamps}.png?v=${designVersion(shop)}`,
    // iPhone: no Google Wallet. Apple Wallet comes later (the customer
    // scans the poster again and gets their card with their stamps).
    googleLink: iphone ? null : await prepareGoogleCard(shop, card),
  };
}

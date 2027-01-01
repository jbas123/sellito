import "server-only";
import { missingText, nextRewardField } from "@/lib/rewards";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadWalletShop, type WalletShop } from "@/lib/wallet/shop-data";
import { googleWalletClient, WALLET_API } from "./auth";
import { buildLoyaltyObject, loyaltyObjectId, type WalletCard } from "./loyalty-object";

// After a stamp, a reward, an undo or an owner's adjustment: updates the customer's card in
// Google Wallet and sends the lock-screen message.

export type CardNews =
  | "stamped" | "middle_redeemed" | "main_redeemed" | "birthday_redeemed"
  | "adjusted"  // the owner added stamps
  | "undone";   // also when the owner removes stamps: nothing to celebrate

type Message = { header: string; body: string };

// The message for the customer. Null = the card changes silently.
export function newsMessage(program: WalletShop["program"], card: WalletCard, news: CardNews): Message | null {
  const next = nextRewardField(program, card.stamps, card.middleRedeemed);
  const nextAt =
    next.label === program.middle_reward_name && !card.middleRedeemed && program.middle_reward_at !== null
      ? program.middle_reward_at
      : program.stamps_required;
  const missing = nextAt - card.stamps;

  switch (news) {
    case "stamped":
      return missing <= 0
        ? { header: "¡Llegaste a tu premio!", body: `Ya podés canjear: ${next.label}.` }
        : { header: "¡Sumaste un sello!", body: `${missingText(missing)} para tu ${next.label}.` };
    case "adjusted": {
      if (missing <= 0) return { header: "¡Llegaste a tu premio!", body: `Ya podés canjear: ${next.label}.` };
      const has = card.stamps === 1 ? "1 sello" : `${card.stamps} sellos`;
      return { header: "¡Sumaste sellos!", body: `Ahora tenés ${has}. ${missingText(missing)} para tu ${next.label}.` };
    }
    case "birthday_redeemed":
      return { header: "¡Feliz cumple!", body: "Disfrutá tu regalo." };
    case "middle_redeemed":
      return { header: "¡Premio canjeado!", body: `Disfrutá tu ${program.middle_reward_name}. Tu tarjeta sigue sumando.` };
    case "main_redeemed":
      return { header: "¡Premio canjeado!", body: `Disfrutá tu ${program.reward_name}. Empezás una tarjeta nueva.` };
    case "undone":
      return null;
  }
}

// Never throws: the stamp is already saved, and a Google problem must not
// stop the shop. The next stamp brings the card up to date anyway.
export async function updateGoogleCard(cardId: string, news: CardNews): Promise<void> {
  try {
    // Read the card again now, so two quick changes (a stamp and its undo)
    // always leave the newest state on the phone.
    const { data, error } = await createAdminClient()
      .from("cards")
      .select("id, stamps, middle_reward_redeemed, last_stamp_at, program_id, shops!inner(slug)")
      .eq("id", cardId)
      .single();
    if (error) throw new Error(error.message);

    const shop = await loadWalletShop((data.shops as unknown as { slug: string }).slug);
    if (!shop || shop.program.id !== data.program_id) return; // card of an old program

    const card: WalletCard = {
      id: data.id,
      stamps: data.stamps,
      middleRedeemed: data.middle_reward_redeemed,
      lastStampAt: data.last_stamp_at ? new Date(data.last_stamp_at) : null,
    };
    const { id, textModulesData, heroImage } = buildLoyaltyObject(shop, card);

    const client = googleWalletClient();
    const url = `${WALLET_API}/loyaltyObject/${id}`;
    const updated = await client.request({
      url,
      method: "PATCH",
      // messages: [] removes the previous message ("Te faltan 3"), which is
      // old news now. When we build campaigns (step 8), keep theirs.
      data: { textModulesData, heroImage, messages: [] },
      validateStatus: () => true,
    });
    if (updated.status === 404) return; // no Google card (e.g. an iPhone customer)
    if (updated.status >= 300) throw new Error(`Google respondió ${updated.status} al actualizar`);

    const message = newsMessage(shop.program, card, news);
    if (!message) return;
    // Google allows 3 of these per card every 24 hours. Beyond that it
    // rejects the message, but the card itself is already up to date.
    const sent = await client.request({
      url: `${url}/addMessage`,
      method: "POST",
      data: { message: { ...message, id: `${news}-${Date.now()}`, messageType: "TEXT_AND_NOTIFY" } },
      validateStatus: () => true,
    });
    if (sent.status >= 300) console.warn(`Google Wallet: tarjeta actualizada, pero sin aviso (${sent.status}).`);
  } catch (e) {
    // Only the error message: never the key, never customer data.
    console.error("Google Wallet: no pudimos actualizar una tarjeta:", (e as Error).message);
  }
}

// A deleted customer: their card stops working. (Google doesn't let us
// erase a card, only mark it as inactive. It never had personal data.)
export async function retireGoogleCard(cardId: string): Promise<void> {
  try {
    const { status } = await googleWalletClient().request({
      url: `${WALLET_API}/loyaltyObject/${loyaltyObjectId(cardId)}`,
      method: "PATCH",
      data: { state: "INACTIVE", messages: [] },
      validateStatus: () => true,
    });
    if (status >= 300 && status !== 404) throw new Error(`Google respondió ${status}`);
  } catch (e) {
    console.error("Google Wallet: no pudimos apagar la tarjeta de un cliente borrado:", (e as Error).message);
  }
}

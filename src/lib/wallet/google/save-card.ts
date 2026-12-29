import "server-only";
import type { WalletShop } from "@/lib/wallet/shop-data";
import { googleWalletClient, WALLET_API } from "./auth";
import { buildLoyaltyObject, type WalletCard } from "./loyalty-object";
import { googleSaveLink } from "./save-link";

// Creates (or refreshes) a customer's card in Google Wallet and returns
// the "Agregar a Google Wallet" link. If Google fails, returns null: the
// customer is already saved, and they can get the link again later by
// signing up with the same WhatsApp and birth date.
export async function prepareGoogleCard(shop: WalletShop, card: WalletCard): Promise<string | null> {
  const body = buildLoyaltyObject(shop, card);
  try {
    const client = googleWalletClient();
    const url = `${WALLET_API}/loyaltyObject`;
    const created = await client.request({ url, method: "POST", data: body, validateStatus: () => true });
    if (created.status === 409) {
      // Already in Google (the customer came back): bring it up to date.
      await client.request({ url: `${url}/${body.id}`, method: "PUT", data: body });
    } else if (created.status >= 300) {
      throw new Error(`Google respondió ${created.status}: ${JSON.stringify(created.data).slice(0, 300)}`);
    }
    return googleSaveLink(body.id, body.classId);
  } catch (e) {
    // Only the error message: never the key, never customer data.
    console.error(`Google Wallet: no pudimos preparar la tarjeta de ${shop.slug}:`, (e as Error).message);
    return null;
  }
}

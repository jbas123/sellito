// Creates or updates a shop's card template (class) in Google Wallet.
//
//   npm run wallet:class -- cafe-demo          → only SHOWS what would be sent
//   npm run wallet:class -- cafe-demo --send   → sends it to Google
//
// Run it again after changing the shop's design, rules or locations.

import { googleWalletAuth, WALLET_API } from "@/lib/wallet/google/auth";
import { buildLoyaltyClass } from "@/lib/wallet/google/loyalty-class";
import { loadWalletShop } from "@/lib/wallet/shop-data";

async function main() {
  const [slug, flag] = process.argv.slice(2);
  if (!slug) throw new Error("Decime el comercio: npm run wallet:class -- cafe-demo");

  const shop = await loadWalletShop(slug);
  if (!shop) throw new Error(`No existe el comercio "${slug}" o no tiene un programa activo.`);

  const body = buildLoyaltyClass(shop);
  console.log(JSON.stringify(body, null, 2));

  if (flag !== "--send") {
    console.log("\nSolo vista previa: no se mandó nada a Google. Agregá --send para mandarlo.");
    return;
  }

  const client = await googleWalletAuth().getClient();
  const url = `${WALLET_API}/loyaltyClass`;
  const existing = await client.request({ url: `${url}/${body.id}`, validateStatus: () => true });

  const result =
    existing.status === 404
      ? await client.request({ url, method: "POST", data: body })
      : await client.request({ url: `${url}/${body.id}`, method: "PUT", data: body });

  const saved = result.data as { id: string; reviewStatus: string };
  console.log(`\n${existing.status === 404 ? "Creada" : "Actualizada"} en Google: ${saved.id} (${saved.reviewStatus})`);
}

main().catch((e) => {
  // Google explains what's wrong in response.data.error; never print the key.
  console.error("Error:", e.response?.data?.error ?? e.message);
  process.exit(1);
});

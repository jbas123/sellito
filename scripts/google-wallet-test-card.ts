// Creates a TEST card in Google Wallet and prints its "Agregar a Google
// Wallet" link. The test card is NOT saved in Supabase (no customer, no
// card row): it only exists in Google, to see how it looks on the phone.
//
//   npm run wallet:test-card -- cafe-demo 3              → shows the card (nothing sent)
//   npm run wallet:test-card -- cafe-demo 3 --send       → new test card + link
//   npm run wallet:test-card -- cafe-demo 4 <id> --send  → updates that test card
//   ... --premio="Café doble de regalo"                  → try a reward name (only on this card)
//
// Updating the same card lets us watch it change on the phone.

import { randomUUID } from "node:crypto";
import { googleWalletAuth, WALLET_API } from "@/lib/wallet/google/auth";
import { buildLoyaltyObject } from "@/lib/wallet/google/loyalty-object";
import { googleSaveLink } from "@/lib/wallet/google/save-link";
import { loadWalletShop } from "@/lib/wallet/shop-data";

async function main() {
  const args = process.argv.slice(2);
  const send = args.includes("--send");
  const rewardLabel = args.find((a) => a.startsWith("--premio="))?.slice("--premio=".length);
  const [slug, stampsArg, cardIdArg] = args.filter((a) => !a.startsWith("--"));
  if (!slug || !stampsArg) throw new Error("Uso: npm run wallet:test-card -- cafe-demo 3 [id] [--send]");

  const shop = await loadWalletShop(slug);
  if (!shop) throw new Error(`No existe el comercio "${slug}" o no tiene un programa activo.`);

  const stamps = Number(stampsArg);
  if (!Number.isInteger(stamps) || stamps < 0 || stamps > shop.program.stamps_required) {
    throw new Error(`Los sellos tienen que ser un número entre 0 y ${shop.program.stamps_required}.`);
  }

  const cardId = cardIdArg ?? randomUUID();
  const middleAt = shop.program.middle_reward_at;
  const body = buildLoyaltyObject(shop, {
    id: cardId,
    stamps,
    // For the test: once past the middle reward, pretend it was redeemed.
    middleRedeemed: middleAt !== null && stamps > middleAt,
    lastStampAt: stamps > 0 ? new Date() : null,
  });
  // Test a reward name on this card only (the label is part of the card).
  if (rewardLabel) {
    const reward = body.textModulesData.find((m) => m.id === "premio");
    if (reward) reward.header = rewardLabel;
  }
  console.log(JSON.stringify(body, null, 2));

  if (!send) {
    console.log("\nSolo vista previa: no se mandó nada a Google. Agregá --send para crear la tarjeta.");
    return;
  }

  const client = await googleWalletAuth().getClient();
  const url = `${WALLET_API}/loyaltyObject`;
  const existing = await client.request({ url: `${url}/${body.id}`, validateStatus: () => true });
  if (existing.status === 404) {
    await client.request({ url, method: "POST", data: body });
  } else {
    await client.request({ url: `${url}/${body.id}`, method: "PUT", data: body });
  }

  console.log(`\n${existing.status === 404 ? "Creada" : "Actualizada"} la tarjeta de prueba ${cardId} (${stamps} sellos).`);
  console.log("\nLink para guardarla en Google Wallet:\n");
  console.log(googleSaveLink(body.id, body.classId));
}

main().catch((e) => {
  // Google explains what's wrong in response.data.error; never print the key.
  console.error("Error:", e.response?.data?.error ?? e.message);
  process.exit(1);
});

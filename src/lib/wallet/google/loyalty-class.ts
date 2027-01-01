import "server-only";
import { birthdayText } from "@/lib/rewards";
import { googleMerchantLocations } from "@/lib/wallet/locations";
import { loadWalletShop, walletImageUrls, type WalletShop } from "@/lib/wallet/shop-data";
import { googleWalletClient, issuerId, WALLET_API } from "./auth";

// The Google Wallet "class": the template shared by all the cards of one
// shop's program (name, logo, color, rules, locations, layout).
// Each customer's card (the "object") points to it and adds its own
// stamps. Reference: developers.google.com/wallet/retail/loyalty-cards

const LANG = "es-419"; // Latin American Spanish

const text = (value: string) => ({ defaultValue: { language: LANG, value } });
const field = (fieldPath: string) => ({ firstValue: { fields: [{ fieldPath }] } });

// Text-module ids that each customer's card (object) fills in.
// The stamp count is not a text: the stamps image (hero) already shows it.
export const OBJECT_MODULES = {
  nextReward: "premio",    // "Medialuna gratis" / "Te faltan 2"
  expiry: "vence",         // "Tus sellos vencen" / "05/03/2027"
} as const;

// One class per program: if a shop changes program, it gets a new class.
export function loyaltyClassId(shop: WalletShop): string {
  return `${issuerId()}.program-${shop.program.id}`;
}

// The texts on the back of the card ("Detalles").
// Google cuts long texts with "...", so each one must fit in 2 lines
// on a phone (about 35 characters per line).
function detailModules(shop: WalletShop) {
  const p = shop.program;
  const modules: { id: string; header: string; body: string }[] = [];

  let howItWorks = `1 sello por visita (máx. ${p.max_stamps_per_day} por día).`;
  if (p.welcome_stamp) howItWorks += " ¡El primero es de regalo!";
  modules.push({ id: "como-funciona", header: "Cómo funciona", body: howItWorks });

  // One line per reward. Names are max 20 characters, so each line fits.
  const rewards = [`${p.stamps_required} sellos: ${p.reward_name}`];
  if (p.middle_reward_at && p.middle_reward_name) {
    rewards.unshift(`${p.middle_reward_at} sellos: ${p.middle_reward_name}`);
  }
  modules.push({ id: "premios", header: "Premios", body: rewards.join("\n") });

  if (p.stamp_expiry_days) {
    modules.push({
      id: "vencimiento",
      header: "Vencimiento",
      body: `Vencen a los ${p.stamp_expiry_days} días de tu última visita.`,
    });
  }
  const birthday = birthdayText(p);
  if (birthday) modules.push({ id: "cumple", header: "Cumpleaños", body: birthday });

  // One line per location: just the address (the location name is
  // usually just the neighborhood, and the address already says where).
  const addresses = shop.locations.map((l) => l.address ?? l.name).join("\n");
  if (addresses) modules.push({ id: "donde", header: "Dónde estamos", body: addresses });

  modules.push({
    id: "datos",
    header: "Tus datos",
    body: "Solo los usamos para tu tarjeta. Podés pedir que los borremos.",
  });
  return modules;
}

export function buildLoyaltyClass(shop: WalletShop) {
  const images = walletImageUrls(shop);

  return {
    id: loyaltyClassId(shop),
    // Google shows programName big and issuerName small at the top, so the
    // shop's name goes in programName and the program's in issuerName.
    issuerName: shop.program.name,
    programName: shop.name,
    programLogo: {
      sourceUri: { uri: images.logo },
      contentDescription: text(`Logo de ${shop.name}`),
    },
    hexBackgroundColor: shop.brand_color,
    countryCode: "AR",
    // UNDER_REVIEW = ready to use. (Our account is in demo mode, so only
    // test accounts can save it until Google approves the account.)
    reviewStatus: "UNDER_REVIEW",
    merchantLocations: googleMerchantLocations(shop.locations),
    textModulesData: detailModules(shop),
    classTemplateInfo: {
      cardTemplateOverride: {
        // A single row, so the card is short and the stamps image (hero,
        // below the QR) stays as high as possible. Without expiry, the
        // right side is empty and Google only shows the reward.
        cardRowTemplateInfos: [
          {
            twoItems: {
              startItem: field(`object.textModulesData['${OBJECT_MODULES.nextReward}']`),
              endItem: field(`object.textModulesData['${OBJECT_MODULES.expiry}']`),
            },
          },
        ],
      },
    },
  };
}

// Creates the class in Google, or updates it if it's already there. The
// change shows up by itself on the cards the customers already have.
export async function sendLoyaltyClass(shop: WalletShop) {
  const body = buildLoyaltyClass(shop);
  const client = googleWalletClient();
  const url = `${WALLET_API}/loyaltyClass`;
  const existing = await client.request({ url: `${url}/${body.id}`, validateStatus: () => true });
  const isNew = existing.status === 404;
  const result = isNew
    ? await client.request({ url, method: "POST", data: body })
    : await client.request({ url: `${url}/${body.id}`, method: "PUT", data: body });
  return { isNew, saved: result.data as { id: string; reviewStatus: string } };
}

// The same, after the owner changes something in the panel. Never throws:
// the change is already saved, and a Google problem must not stop it.
export async function updateGoogleClass(slug: string): Promise<void> {
  try {
    const shop = await loadWalletShop(slug);
    if (shop) await sendLoyaltyClass(shop);
  } catch (e) {
    console.error("Google Wallet: no pudimos actualizar los textos de las tarjetas:", (e as Error).message);
  }
}

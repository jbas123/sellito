import "server-only";
import { googleMerchantLocations } from "@/lib/wallet/locations";
import { walletImageUrls, type WalletShop } from "@/lib/wallet/shop-data";
import { issuerId } from "./auth";

// The Google Wallet "class": the template shared by all the cards of one
// shop's program (name, logo, color, rules, locations, layout).
// Each customer's card (the "object") points to it and adds its own
// stamps. Reference: developers.google.com/wallet/retail/loyalty-cards

const LANG = "es-419"; // Latin American Spanish

const text = (value: string) => ({ defaultValue: { language: LANG, value } });
const field = (fieldPath: string) => ({ firstValue: { fields: [{ fieldPath }] } });

// Text-module ids that each customer's card (object) fills in (build step 5).
export const OBJECT_MODULES = {
  stamps: "sellos",        // "Sellos" / "3 de 10"
  nextReward: "premio",    // "Medialuna gratis" / "Te faltan 2"
  expiry: "vence",         // "Tus sellos vencen" / "05/03/2027"
  stampsImage: "imagen-sellos",
} as const;

// One class per program: if a shop changes program, it gets a new class.
export function loyaltyClassId(shop: WalletShop): string {
  return `${issuerId()}.program-${shop.program.id}`;
}

// The texts on the back of the card ("Detalles").
function detailModules(shop: WalletShop) {
  const p = shop.program;
  const modules: { id: string; header: string; body: string }[] = [];

  let howItWorks = `Sumás 1 sello por visita (máximo ${p.max_stamps_per_day} por día).`;
  if (p.welcome_stamp) howItWorks += " Tu primer sello te lo regalamos al sumarte.";
  modules.push({ id: "como-funciona", header: "Cómo funciona", body: howItWorks });

  const rewards = [`A los ${p.stamps_required} sellos: ${p.reward_name}.`];
  if (p.middle_reward_at && p.middle_reward_name) {
    rewards.unshift(`A los ${p.middle_reward_at} sellos: ${p.middle_reward_name}.`);
  }
  modules.push({ id: "premios", header: "Premios", body: rewards.join("\n") });

  if (p.stamp_expiry_days) {
    modules.push({
      id: "vencimiento",
      header: "Vencimiento",
      body: `Tus sellos vencen ${p.stamp_expiry_days} días después de tu última visita. Cada visita corre la fecha.`,
    });
  }
  if (p.birthday_reward_name) {
    modules.push({
      id: "cumple",
      header: "Cumpleaños",
      body: `En tu cumpleaños te regalamos: ${p.birthday_reward_name}.`,
    });
  }

  const addresses = shop.locations
    .map((l) => (l.address ? `${l.name} · ${l.address}` : l.name))
    .join("\n");
  if (addresses) modules.push({ id: "donde", header: "Dónde estamos", body: addresses });

  modules.push({
    id: "datos",
    header: "Tus datos",
    body: `${shop.name} usa tus datos solo para tu tarjeta de sellos. Podés pedir que los borremos cuando quieras.`,
  });
  return modules;
}

export function buildLoyaltyClass(shop: WalletShop) {
  const images = walletImageUrls(shop);

  return {
    id: loyaltyClassId(shop),
    issuerName: shop.name,
    programName: shop.program.name,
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
        cardRowTemplateInfos: [
          {
            twoItems: {
              startItem: field(`object.textModulesData['${OBJECT_MODULES.stamps}']`),
              endItem: field(`object.textModulesData['${OBJECT_MODULES.nextReward}']`),
            },
          },
          // Shops without expiry leave this empty, and Google hides the row.
          { oneItem: { item: field(`object.textModulesData['${OBJECT_MODULES.expiry}']`) } },
        ],
      },
      // The stamps picture above the QR (see the design decision).
      cardBarcodeSectionDetails: {
        firstTopDetail: {
          fieldSelector: {
            fields: [{ fieldPath: `object.imageModulesData['${OBJECT_MODULES.stampsImage}'].mainImage` }],
          },
        },
      },
    },
  };
}

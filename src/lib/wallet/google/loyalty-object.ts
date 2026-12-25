import "server-only";
import { nextRewardField } from "@/lib/rewards";
import { walletImageUrls, type WalletShop } from "@/lib/wallet/shop-data";
import { issuerId } from "./auth";
import { loyaltyClassId, OBJECT_MODULES } from "./loyalty-class";

// The Google Wallet "object": one customer's card. It points to the
// shop's class (the template) and adds what is personal to this card:
// next reward, expiry date, the stamps picture (full-width "hero" image
// below the QR) and the QR.
// No customer name or other personal data goes here.

const LANG = "es-419";
const text = (value: string) => ({ defaultValue: { language: LANG, value } });

export type WalletCard = {
  id: string;                 // random card id: the only thing in the QR
  stamps: number;
  middleRedeemed: boolean;    // already took the middle reward on this card
  lastStampAt: Date | null;   // for the rolling expiry date
};

export function loyaltyObjectId(cardId: string): string {
  return `${issuerId()}.card-${cardId}`;
}

// "28/02/2027" in Buenos Aires time.
function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function buildLoyaltyObject(shop: WalletShop, card: WalletCard) {
  const p = shop.program;
  const images = walletImageUrls(shop);
  const next = nextRewardField(p, card.stamps, card.middleRedeemed);

  const modules: { id: string; header: string; body: string }[] = [
    { id: OBJECT_MODULES.nextReward, header: next.label, body: next.value },
  ];
  // Rolling expiry: N days after the last stamp. Without stamps there is
  // nothing to expire, so the row stays empty and Google hides it.
  if (p.stamp_expiry_days && card.lastStampAt && card.stamps > 0) {
    const expires = new Date(card.lastStampAt.getTime() + p.stamp_expiry_days * 86_400_000);
    modules.push({ id: OBJECT_MODULES.expiry, header: "Tus sellos vencen", body: formatDate(expires) });
  }

  return {
    id: loyaltyObjectId(card.id),
    classId: loyaltyClassId(shop),
    state: "ACTIVE",
    barcode: {
      type: "QR_CODE",
      value: card.id,
      alternateText: "Mostralo en caja para sumar tu sello",
    },
    textModulesData: modules,
    // The stamps picture, full width below the QR. Only here: an image
    // module would show it a second time on the card.
    heroImage: {
      sourceUri: { uri: images.stamps(card.stamps) },
      contentDescription: text(`${card.stamps} de ${p.stamps_required} sellos`),
    },
  };
}

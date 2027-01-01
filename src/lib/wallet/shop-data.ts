import "server-only";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

// Everything the wallet cards need to know about a shop, read in one place.
// Only shop data: no customer data here.

export type WalletShop = {
  name: string;
  slug: string;
  brand_color: string;
  stamp_color: string;
  card_symbol: string;
  card_photo_url: string | null;
  program: {
    id: string;
    name: string;
    stamps_required: number;
    reward_name: string;
    middle_reward_at: number | null;
    middle_reward_name: string | null;
    welcome_stamp: boolean;
    stamp_expiry_days: number | null;
    birthday_reward_name: string | null;
    birthday_surprise: boolean;
    max_stamps_per_day: number;
  };
  locations: {
    name: string;
    address: string | null;
    latitude: number | null;
    longitude: number | null;
  }[];
};

export async function loadWalletShop(slug: string): Promise<WalletShop | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("shops")
    .select(
      `name, slug, brand_color, stamp_color, card_symbol, card_photo_url,
       programs(id, name, stamps_required, reward_name, middle_reward_at, middle_reward_name,
                welcome_stamp, stamp_expiry_days, birthday_reward_name, birthday_surprise, max_stamps_per_day),
       locations(name, address, latitude, longitude, created_at)`,
    )
    .eq("slug", slug)
    .eq("programs.active", true)
    .maybeSingle();

  if (error) throw new Error(`No pudimos leer el comercio ${slug}: ${error.message}`);
  if (!data || data.programs.length === 0) return null;

  const { programs, locations, ...shop } = data;
  return {
    ...shop,
    program: programs[0],
    // Oldest first, so the first 10 are always the same ones.
    locations: [...locations].sort((a, b) => a.created_at.localeCompare(b.created_at)),
  };
}

// Bump this when we change how the images are drawn (sizes, shades...),
// so every shop's images get a new URL and phones download them again.
const IMAGE_DRAWING_VERSION = 3;

// A short code that changes whenever the card's look changes.
// It goes at the end of image URLs (?v=...), so phones download the new
// picture instead of showing an old one they had saved.
export function designVersion(shop: WalletShop): string {
  const look = [
    IMAGE_DRAWING_VERSION,
    shop.brand_color,
    shop.stamp_color,
    shop.card_symbol,
    shop.card_photo_url ?? "",
    shop.program.stamps_required,
    shop.program.middle_reward_at ?? "",
  ].join("|");
  return createHash("sha256").update(look).digest("hex").slice(0, 8);
}

// Public URLs of the card images. Google and the phones download them
// from here, so it must be the real https address (Vercel), even when
// we run things on our computer: that's WALLET_PUBLIC_URL.
export function walletImageUrls(shop: WalletShop) {
  const base = process.env.WALLET_PUBLIC_URL ?? process.env.NEXT_PUBLIC_APP_URL;
  const v = designVersion(shop);
  return {
    logo: `${base}/api/wallet/logo/${shop.slug}.png?v=${v}`,
    stamps: (count: number) => `${base}/api/wallet/stamps/${shop.slug}/${count}.png?v=${v}`,
  };
}

import { ImageResponse } from "next/og";
import { createAdminClient } from "@/lib/supabase/admin";
import { StampsImage, STAMPS_IMAGE_SIZE } from "@/lib/wallet/stamps-image";
import { isSymbolName } from "@/lib/wallet/symbols";

// The stamps picture for a wallet card.
// URL: /api/wallet/stamps/cafe-demo/3.png  → Café Demo with 3 stamps.
// It's public on purpose (Google downloads it), and it has no customer data:
// only the shop's colors and the number of stamps.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ shop: string; image: string }> },
) {
  const { shop: slug, image } = await params;

  const match = /^(\d{1,2})\.png$/.exec(image);
  if (!/^[a-z0-9-]+$/.test(slug) || !match) {
    return new Response("No encontrado", { status: 404 });
  }
  const stamps = Number(match[1]);

  const supabase = createAdminClient();
  const { data: shop, error } = await supabase
    .from("shops")
    .select("brand_color, stamp_color, card_symbol, programs(stamps_required, middle_reward_at)")
    .eq("slug", slug)
    .eq("programs.active", true)
    .maybeSingle();

  if (error) {
    console.error("stamps image: could not read the shop", error.message);
    return new Response("Error", { status: 500 });
  }
  const program = shop?.programs[0];
  if (!shop || !program || stamps > program.stamps_required || !isSymbolName(shop.card_symbol)) {
    return new Response("No encontrado", { status: 404 });
  }

  return new ImageResponse(
    (
      <StampsImage
        stamps={stamps}
        stampsRequired={program.stamps_required}
        middleRewardAt={program.middle_reward_at}
        background={shop.brand_color}
        stampColor={shop.stamp_color}
        symbol={shop.card_symbol}
      />
    ),
    {
      ...STAMPS_IMAGE_SIZE,
      headers: {
        // Phones and Vercel can keep the picture for a day.
        // When a shop changes its design, the card will point to a new URL
        // (with ?v=...), so nobody sees old colors.
        "Cache-Control": "public, max-age=86400, s-maxage=86400",
      },
    },
  );
}

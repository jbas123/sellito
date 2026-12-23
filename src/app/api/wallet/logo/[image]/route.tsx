import { ImageResponse } from "next/og";
import { createAdminClient } from "@/lib/supabase/admin";
import { SYMBOLS, isSymbolName } from "@/lib/wallet/symbols";

// The round logo at the top of the wallet card: the shop's symbol
// on its stamp color. URL: /api/wallet/logo/cafe-demo.png
// Google cuts it into a circle itself, so we draw a full square
// and keep the symbol inside the middle (Google asks not to pre-cut it).
const SIZE = 660; // Google's minimum

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ image: string }> },
) {
  const { image } = await params;
  const match = /^([a-z0-9-]+)\.png$/.exec(image);
  if (!match) return new Response("No encontrado", { status: 404 });

  const supabase = createAdminClient();
  const { data: shop, error } = await supabase
    .from("shops")
    .select("brand_color, stamp_color, card_symbol")
    .eq("slug", match[1])
    .maybeSingle();

  if (error) {
    console.error("logo image: could not read the shop", error.message);
    return new Response("Error", { status: 500 });
  }
  if (!shop || !isSymbolName(shop.card_symbol)) {
    return new Response("No encontrado", { status: 404 });
  }

  const symbolSize = SIZE * 0.46;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: shop.stamp_color,
        }}
      >
        <svg
          width={symbolSize}
          height={symbolSize}
          viewBox="0 0 24 24"
          fill="none"
          stroke={shop.brand_color}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {SYMBOLS[shop.card_symbol]}
        </svg>
      </div>
    ),
    {
      width: SIZE,
      height: SIZE,
      headers: { "Cache-Control": "public, max-age=86400, s-maxage=86400" },
    },
  );
}

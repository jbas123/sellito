import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { birthdayText } from "@/lib/rewards";
import { loadSignupShop } from "@/lib/signup/shop";
import { pageShades } from "@/lib/wallet/colors";
import { isSymbolName } from "@/lib/wallet/symbols";
import { ShopTheme } from "./parts";
import { SignupView } from "./signup-view";

// The shop's signup page: /c/cafe-demo. Customers get here by scanning
// the QR poster in the shop.
export default function SignupPage({ params }: PageProps<"/c/[slug]">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-zinc-500">Cargando…</p>}>
      <Signup params={params} />
    </Suspense>
  );
}

async function Signup({ params }: { params: Promise<{ slug: string }> }) {
  // Always fresh from the database (the shop may have changed its rules).
  await connection();
  const { slug } = await params;
  const shop = await loadSignupShop(slug);
  if (!shop || !isSymbolName(shop.card_symbol)) notFound();

  const p = shop.program;
  return (
    <ShopTheme shades={pageShades(shop.brand_color, shop.stamp_color)}>
      <SignupView
        shop={{
          name: shop.name,
          slug: shop.slug,
          symbol: shop.card_symbol,
          stampsRequired: p.stamps_required,
          rewardName: p.reward_name,
          middleAt: p.middle_reward_at,
          middleName: p.middle_reward_name,
          welcomeStamp: p.welcome_stamp,
          birthdayGift: birthdayText(p),
          fields: shop.fields,
        }}
      />
    </ShopTheme>
  );
}

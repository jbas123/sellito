import { headers } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { readCardLink } from "@/lib/card-link";
import { nextRewardField } from "@/lib/rewards";
import { isApplePhone } from "@/lib/signup/request";
import { createAdminClient } from "@/lib/supabase/admin";
import { pageShades } from "@/lib/wallet/colors";
import { prepareGoogleCard } from "@/lib/wallet/google/save-card";
import { designVersion, loadWalletShop, type WalletShop } from "@/lib/wallet/shop-data";
import { isSymbolName, type SymbolName } from "@/lib/wallet/symbols";
import { Footer, headingFont, IconCircle, ShopHeader, ShopTheme } from "../../c/[slug]/parts";
import { Done } from "../../c/[slug]/signup-view";

// The link the owner sends from "Reenviar tarjeta": the customer's card,
// ready to save again. It works for 7 days.
export default function ResentCardPage({ params }: PageProps<"/t/[token]">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-zinc-500">Cargando…</p>}>
      <ResentCard params={params} />
    </Suspense>
  );
}

async function ResentCard({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const link = readCardLink((await params).token);
  if (!link) return <Expired shop={null} />;

  const { data: customer, error } = await createAdminClient()
    .from("customers")
    .select("name, phone, shops!inner(slug), cards(id, program_id, stamps, middle_reward_redeemed, last_stamp_at)")
    .eq("id", link.customerId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw new Error(`No pudimos abrir un link de tarjeta: ${error.message}`);
  // Nobody with that id, or the link is false or was sent to an old number.
  if (!customer || !link.isFor(customer.phone)) return <Expired shop={null} />;

  const shop = await loadWalletShop((customer.shops as unknown as { slug: string }).slug);
  const row = customer.cards.find((k) => k.program_id === shop?.program.id);
  if (!shop || !isSymbolName(shop.card_symbol)) return <Expired shop={null} />;
  if (link.expired || !row) return <Expired shop={shop} />;

  const card = {
    id: row.id,
    stamps: row.stamps,
    middleRedeemed: row.middle_reward_redeemed,
    lastStampAt: row.last_stamp_at ? new Date(row.last_stamp_at) : null,
  };
  const iphone = isApplePhone(await headers());
  return (
    <Page shop={shop}>
      <Done resent shop={{ name: shop.name, symbol: shop.card_symbol, stampsRequired: shop.program.stamps_required }}
        state={{
          step: "done",
          returning: true,
          iphone,
          firstName: "",
          stamps: card.stamps,
          nextReward: nextRewardField(shop.program, card.stamps, card.middleRedeemed),
          stampsImage: `/api/wallet/stamps/${shop.slug}/${card.stamps}.png?v=${designVersion(shop)}`,
          googleLink: iphone ? null : await prepareGoogleCard(shop, card),
        }} />
    </Page>
  );
}

function Page({ shop, children }: { shop: WalletShop; children: React.ReactNode }) {
  return (
    <ShopTheme shades={pageShades(shop.brand_color, shop.stamp_color)}>
      <ShopHeader name={shop.name} symbol={shop.card_symbol as SymbolName} />
      {children}
      <Footer />
    </ShopTheme>
  );
}

function Expired({ shop }: { shop: WalletShop | null }) {
  const message = (
    <main className="flex flex-col items-center px-6 pt-14 text-center">
      <IconCircle>
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="12" cy="12" r="9" /><path d="M12 7v5.5l3.5 2" />
        </svg>
      </IconCircle>
      <h1 className={`${headingFont} mt-5 text-[34px] leading-[1.1] font-extrabold tracking-[-0.5px]`}>Este link venció</h1>
      <p className="mt-3 text-xl leading-[1.45]">Pedile uno nuevo al comercio.</p>
      <p className="mt-2 text-[17px] text-(--muted)">Tus sellos siguen guardados.</p>
    </main>
  );
  if (shop) return <Page shop={shop}>{message}</Page>;
  // We don't know which shop it was: Sellito's own colors.
  return <ShopTheme shades={pageShades("#16131F", "#FF7A2F")}>{message}<Footer /></ShopTheme>;
}

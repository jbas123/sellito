import { heading, Stamp } from "@/components/brand";
import type { PanelShop } from "@/lib/panel/data";
import { cardShades } from "@/lib/wallet/colors";

// The 8 or 10 stamps, in the shop's colors, as the customer sees them.
export function CardStamps({ look, stamps, inWindow = false, className = "" }: {
  look: Pick<PanelShop, "brand_color" | "stamp_color" | "card_symbol" | "program">; stamps: number; inWindow?: boolean; className?: string;
}) {
  const { stamps_required: total, middle_reward_at: middleAt } = look.program;
  const shades = cardShades(look.brand_color, look.stamp_color);
  // A window on a computer is narrower than the customer's page.
  const size = `size-[clamp(36px,12.5vw,50px)] lg:size-12 ${inWindow ? "" : "xl:size-14.5"}`;
  return (
    <div role="img" aria-label={`${stamps} de ${total} sellos`}
      className={`grid justify-center gap-x-[clamp(8px,3vw,12px)] gap-y-2.5 rounded-[18px] py-4 ${inWindow ? "" : "xl:gap-x-6"} ${total === 8 ? "grid-cols-[repeat(4,auto)]" : "grid-cols-[repeat(5,auto)]"} ${className}`}
      style={{ background: shades.panel }}>
      {Array.from({ length: total }, (_, i) => i + 1).map((n) => {
        if (n <= stamps) return <Stamp key={n} symbol={look.card_symbol} fill={look.stamp_color} line={look.brand_color} className={size} />;
        const reward = n === middleAt || n === total;
        return (
          <span key={n} className={`${size} ${heading} flex items-center justify-center rounded-full text-lg font-bold ${reward ? "border-3" : "border-2"}`}
            style={{ borderColor: reward ? look.stamp_color : shades.emptyRing }}>
            {reward ? n : ""}
          </span>
        );
      })}
    </div>
  );
}

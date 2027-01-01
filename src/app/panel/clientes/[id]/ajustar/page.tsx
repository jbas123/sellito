import { NeedCode } from "../../../need-code";
import { WindowPage } from "../window-page";
import { AdjustForm } from "./adjust-form";

// Adds or removes stamps, only the owner and with their code.
export default function AdjustPage({ params }: PageProps<"/panel/clientes/[id]/ajustar">) {
  return (
    <WindowPage params={params}>
      {({ shop, customer: c, back }) => (
        <NeedCode path={`${back}/ajustar`} back={back} name={c.name}>
          <AdjustForm key={c.stamps} id={c.id} name={c.name} back={back} had={c.stamps} middleRedeemed={c.middleRedeemed}
            look={{ brand_color: shop.brand_color, stamp_color: shop.stamp_color, card_symbol: shop.card_symbol, program: shop.program }} />
        </NeedCode>
      )}
    </WindowPage>
  );
}

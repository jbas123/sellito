import { firstName } from "@/lib/panel/texts";
import { ButtonLink, card, Subtitle } from "../../../ui";
import { turnOffPromos } from "../../actions";
import { WindowPage } from "../window-page";
import { ActionButton, Window } from "../../../windows";

// Promos can only be turned off here. Turning them on is the customer's
// decision: they do it on the signup page.
export default function PromosPage({ params }: PageProps<"/panel/clientes/[id]/promos">) {
  return (
    <WindowPage params={params}>
      {({ shop, customer: c, back }) => (
        <Window title={`¿Apagar las promos de ${firstName(c.name)}?`} back={back} name={c.name} buttons={
          <>
            <ButtonLink href={back} kind="line">No, volver</ButtonLink>
            <ActionButton action={turnOffPromos.bind(null, c.id)} kind="tinta">Apagar promos</ActionButton>
          </>
        }>
          <p className="text-lg">No le van a llegar más novedades ni promos de {shop.name}.</p>
          <section className={`${card} p-4.5`}>
            <Subtitle>Lo que no cambia</Subtitle>
            <p className="mt-1.5 text-gris-tinta">Sigue sumando sellos y su tarjeta le sigue avisando cuánto le falta.</p>
          </section>
          <section className={`${card} p-4.5`}>
            <Subtitle>Si después las quiere de nuevo</Subtitle>
            <p className="mt-1.5 text-gris-tinta">Las tiene que aceptar {firstName(c.name)}, escaneando el QR del mostrador. Vos no las podés prender.</p>
          </section>
        </Window>
      )}
    </WindowPage>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/brand";
import { ButtonLink, card, Subtitle } from "../../../ui";
import { forgetCustomer } from "../../actions";
import { WindowPage } from "../window-page";
import { ActionButton, Window } from "../../../windows";

// Deleting erases who the customer was; the history stays without a name.
export default function DeletePage({ params }: PageProps<"/panel/clientes/[id]/borrar">) {
  return (
    <WindowPage params={params}>
      {({ customer: c, back }) => (
        <Window title={`¿Borrar a ${c.name}?`} back={back} name={c.name} buttons={
          <>
            <ButtonLink href={back} kind="line">No, volver</ButtonLink>
            <ActionButton action={forgetCustomer.bind(null, c.id)} kind="rojo" icon="trash">Borrar sus datos</ActionButton>
          </>
        }>
          <p className="text-lg font-bold">No se puede deshacer.</p>
          <List title="Se borra" icon="close" color="text-[#B3261E]" items={[
            "Su nombre, WhatsApp, fecha de nacimiento y email",
            <>Su tarjeta{c.stamps > 0 && (c.stamps === 1 ? " y el sello que tiene" : ` y los ${c.stamps} sellos que tiene`)}. Si se vuelve a anotar, empieza de cero</>,
          ]} />
          <List title="Queda en tu historial, sin su nombre" icon="check" color="" items={[
            "Los sellos y premios que ya le diste, como “Cliente borrado”",
            "Los números de sellos y premios no bajan, y los sellos manuales se siguen viendo",
          ]} />
          {c.marketing && (
            <p className="text-gris-tinta">
              Si solo no quiere más mensajes, alcanza con <Link href={`${back}/promos`} className="font-bold text-tinta underline underline-offset-3">apagar las promos</Link>.
            </p>
          )}
        </Window>
      )}
    </WindowPage>
  );
}

function List({ title, icon, color, items }: { title: string; icon: "close" | "check"; color: string; items: ReactNode[] }) {
  return (
    <section className={`${card} p-4.5`}>
      <Subtitle>{title}</Subtitle>
      <ul className="mt-3 flex flex-col gap-3 leading-snug">
        {items.map((item, i) => (
          <li key={i} className="flex gap-3"><span className={color}><Icon name={icon} size={22} /></span><span>{item}</span></li>
        ))}
      </ul>
    </section>
  );
}

import { redirect } from "next/navigation";
import { Suspense } from "react";
import { loadLocal } from "@/lib/panel/data";
import { ButtonLink, card, Loading, Subtitle } from "../../../ui";
import { ActionButton, Window } from "../../../windows";
import { disconnectPhone } from "../../actions";
import { phoneName } from "../phone-text";

export default function DisconnectPage({ params }: PageProps<"/panel/local/celulares/[phone]">) {
  return <Suspense fallback={<Loading />}><Disconnect params={params} /></Suspense>;
}

async function Disconnect({ params }: Pick<PageProps<"/panel/local/celulares/[phone]">, "params">) {
  const back = "/panel/local/celulares";
  const { phone: id } = await params;
  const phone = (await loadLocal()).phones.find((p) => p.id === id);
  if (!phone) redirect(back);
  return (
    <Window title="¿Desconectar este celular?" back={back} name="Celulares" buttons={
      <>
        <ButtonLink href={back} kind="line">No, volver</ButtonLink>
        <ActionButton action={disconnectPhone.bind(null, phone.id)} kind="rojo">Desconectar</ActionButton>
      </>
    }>
      <p className="text-lg font-bold">{phoneName(phone)}</p>
      <p className="text-lg">
        El escáner deja de andar en ese celular al instante.{phone.usedBy && <> <strong>{phone.usedBy} lo está usando ahora.</strong></>}
      </p>
      <section className={`${card} p-4.5`}>
        <Subtitle>Cuándo conviene</Subtitle>
        <p className="mt-1.5 text-gris-tinta">Si se perdió, si lo robaron o si ya no es del local.</p>
      </section>
      <section className={`${card} p-4.5`}>
        <Subtitle>Para volver a usarlo</Subtitle>
        <p className="mt-1.5 text-gris-tinta">Entrás de nuevo en ese celular con tu email y tu contraseña. Los empleados y sus PIN no cambian.</p>
      </section>
    </Window>
  );
}

import { firstName } from "@/lib/panel/texts";
import { ButtonLink, card, Subtitle } from "../../../../ui";
import { ActionButton, Window } from "../../../../windows";
import { turnStaffOff } from "../../../actions";
import { StaffWindow } from "../../staff-window";

// Employees are turned off, never deleted, so their history stays.
export default function TurnOffPage({ params }: PageProps<"/panel/local/empleados/[id]/apagar">) {
  return (
    <StaffWindow params={params}>
      {(s, back) => (
        <Window title={`¿Apagar a ${firstName(s.name)}?`} back={back} name={s.name} buttons={
          <>
            <ButtonLink href={back} kind="line">No, volver</ButtonLink>
            <ActionButton action={turnStaffOff.bind(null, s.id)} kind="tinta">Apagar a {firstName(s.name)}</ActionButton>
          </>
        }>
          <p className="text-lg">No va a poder usar más el escáner. Si está en turno, se corta ahora.</p>
          <section className={`${card} p-4.5`}>
            <Subtitle>Lo que no cambia</Subtitle>
            <p className="mt-1.5 text-gris-tinta">Los sellos y premios que dio siguen en el historial con su nombre.</p>
          </section>
          <section className={`${card} p-4.5`}>
            <Subtitle>Si vuelve</Subtitle>
            <p className="mt-1.5 text-gris-tinta">Lo prendés de nuevo desde Empleados, con el mismo PIN o con otro.</p>
          </section>
        </Window>
      )}
    </StaffWindow>
  );
}

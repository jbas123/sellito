import { Suspense } from "react";
import { hourText } from "@/lib/dates";
import { loadLocal, type PanelStaff } from "@/lib/panel/data";
import { stampsText } from "@/lib/panel/texts";
import { ButtonLink, Empty, Loading, Subtitle, Title } from "../../ui";
import { BackLink, Pane } from "../../windows";
import { RowLink } from "../links";

// The employees. On a computer the list stays on top, and the one that is
// open goes below it.
export default function StaffLayout({ children }: LayoutProps<"/panel/local/empleados">) {
  const add = "/panel/local/empleados/nuevo";
  return (
    <>
      <Suspense>
        <Pane className="flex-1 gap-4.5 px-5 pt-5 pb-7 lg:flex-none lg:p-0">
          <BackLink href="/panel/local">Mi local</BackLink>
          <div className="flex flex-wrap items-center justify-between gap-3.5">
            <Title className="text-[38px] lg:text-[34px]">Empleados</Title>
            <ButtonLink href={add} kind="mandarina" icon="plus" className="hidden h-13! w-auto! text-[17px]! lg:flex">Agregar empleado</ButtonLink>
          </div>
          <p className="text-gris-tinta">Cada uno entra al escáner con su nombre y su PIN.</p>
          <Suspense fallback={<Loading />}><StaffList /></Suspense>
          <ButtonLink href={add} kind="mandarina" icon="plus" className="mt-auto lg:hidden">Agregar empleado</ButtonLink>
        </Pane>
      </Suspense>
      {children}
    </>
  );
}

async function StaffList() {
  const { staff } = await loadLocal();
  const on = staff.filter((s) => s.active);
  const off = staff.filter((s) => !s.active);
  return (
    <>
      {on.length === 0 && <Empty title="Todavía no hay empleados">Agregá a quien vaya a usar el escáner. También podés agregarte a vos.</Empty>}
      <Rows people={on} />
      {off.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <Subtitle>Apagados</Subtitle>
          <Rows people={off} />
        </section>
      )}
    </>
  );
}

function Rows({ people }: { people: PanelStaff[] }) {
  return (
    <div className="grid gap-2.5 lg:grid-cols-2">
      {people.map((s) => (
        <RowLink key={s.id} href={`/panel/local/empleados/${s.id}`} title={s.name} off={!s.active}>{describe(s)}</RowLink>
      ))}
    </div>
  );
}

function describe(s: PanelStaff): string {
  if (!s.active) return "No puede usar el escáner";
  if (!s.hasPin) return "Todavía no tiene PIN";
  const week = `${stampsText(s.stamps)} esta semana`;
  return s.shiftSince ? `En turno desde las ${hourText(s.shiftSince)} · ${week}` : week;
}

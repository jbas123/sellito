import Link from "next/link";
import { Suspense } from "react";
import { heading } from "@/components/brand";
import { hourText } from "@/lib/dates";
import { loadLocal } from "@/lib/panel/data";
import { firstName } from "@/lib/panel/texts";
import { ButtonLink, card, Empty, Loading, small, Subtitle, Title } from "../../../ui";
import { BackLink, Pane } from "../../../windows";

// One employee. The pages inside (nombre, pin, apagar, prender) open as
// windows over it.
export default function EmployeeLayout({ children, params }: LayoutProps<"/panel/local/empleados/[id]">) {
  return (
    <>
      <Suspense>
        <Pane className="flex-1 gap-4.5 px-5 pt-5 pb-7 lg:mt-7 lg:p-0">
          <BackLink href="/panel/local/empleados">Empleados</BackLink>
          <Suspense fallback={<Loading />}><Employee params={params} /></Suspense>
        </Pane>
      </Suspense>
      {children}
    </>
  );
}

async function Employee({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = (await loadLocal()).staff.find((x) => x.id === id);
  if (!s) return <Empty title="Ese empleado no está en tu lista" />;

  const base = `/panel/local/empleados/${s.id}`;
  const turn = s.active
    ? <ButtonLink href={`${base}/apagar`} kind="line">Apagar a {firstName(s.name)}</ButtonLink>
    : <ButtonLink href={`${base}/prender`} kind="tinta">Prender a {firstName(s.name)}</ButtonLink>;
  const state = !s.active ? "Apagado: no puede usar el escáner"
    : !s.hasPin ? "Todavía no tiene PIN: no puede usar el escáner"
    : s.shiftSince ? `En turno desde las ${hourText(s.shiftSince)}` : "Ahora no está en turno";

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3.5">
        <div className="min-w-0 flex-[1_1_240px]">
          <Title className="text-[38px] lg:text-[28px]">{s.name}</Title>
          <p className="mt-1.5 text-gris-tinta">{state}</p>
        </div>
        <div className="hidden shrink-0 lg:block">{turn}</div>
      </div>
      <section className={`${card} px-4.5 pt-4 pb-3`}>
        <Subtitle>Esta semana</Subtitle>
        <div className="mt-3 flex gap-2.5">
          <Figure value={s.stamps} name={s.stamps === 1 ? "sello" : "sellos"} />
          <Figure value={s.manual} name={s.manual === 1 ? "manual" : "manuales"} />
          <Figure value={s.rewards} name={s.rewards === 1 ? "premio" : "premios"} />
        </div>
        {s.manual > 0
          ? <Link href={`/panel/historial?ver=manuales&quien=${s.id}`} className="mt-1 flex min-h-11 w-fit items-center font-bold underline underline-offset-3">Ver sus manuales</Link>
          : <div className="h-1.5" />}
      </section>
      <section className={`${card} px-4.5 py-1`}>
        <Line name="Nombre" detail="Así aparece en el escáner y en el historial" href={`${base}/nombre`} action="Editar" />
        {s.active && (
          <Line name="PIN" detail={s.hasPin ? "No se puede ver. Si se lo olvidó, ponele uno nuevo" : "Ponele uno para que pueda entrar"}
            href={`${base}/pin`} action={s.hasPin ? "Cambiar" : "Elegir"} />
        )}
      </section>
      <div className="mt-auto lg:hidden">{turn}</div>
    </>
  );
}

function Figure({ value, name }: { value: number; name: string }) {
  return (
    <p className="min-w-0 flex-1">
      <strong className={`${heading} block text-[38px] leading-none font-extrabold`}>{value}</strong>
      <span className="text-base font-bold">{name}</span>
    </p>
  );
}

function Line({ name, detail, href, action }: { name: string; detail: string; href: string; action: string }) {
  return (
    <div className="flex items-center gap-3.5 border-[#EADFD3] py-3 not-first:border-t">
      <div className="min-w-0 flex-1">
        <strong className="block">{name}</strong>
        <span className={`block text-gris-tinta ${small}`}>{detail}</span>
      </div>
      <Link href={href} aria-label={`${action} ${name}`} className="flex min-h-11 shrink-0 items-center rounded-[14px] border-2 border-tinta px-4 text-base font-bold">{action}</Link>
    </div>
  );
}

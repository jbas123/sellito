import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { loadLocal, type PanelStaff } from "@/lib/panel/data";
import { NeedCode } from "../../need-code";
import { Loading } from "../../ui";
import { Fresh } from "../../windows";

// What the windows of an employee do first: find them, or go back to the
// list. "asksCode": the window that needs the owner's code.
export function StaffWindow({ params, asksCode, children }: {
  params: Promise<{ id: string }>; asksCode?: "pin" | "prender"; children: (person: PanelStaff, back: string) => ReactNode;
}) {
  return <Suspense fallback={<Loading />}><Content params={params} asksCode={asksCode}>{children}</Content></Suspense>;
}

async function Content({ params, asksCode, children }: Parameters<typeof StaffWindow>[0]) {
  const { id } = await params;
  const person = (await loadLocal()).staff.find((s) => s.id === id);
  if (!person) redirect("/panel/local/empleados");
  const back = `/panel/local/empleados/${person.id}`;
  const window = children(person, back);
  return (
    <Fresh>
      {asksCode ? <NeedCode path={`${back}/${asksCode}`} back={back} name={person.name}>{window}</NeedCode> : window}
    </Fresh>
  );
}

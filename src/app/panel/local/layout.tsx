import { Suspense } from "react";
import { getPanel, loadLocal, type PanelStaff } from "@/lib/panel/data";
import { Loading, Title } from "../ui";
import { Pane } from "../windows";
import { RowLink } from "./links";

// "Mi local". On a computer the list stays on the left and each part opens
// on the right; on the phone each one is its own screen.
export default function LocalLayout({ children }: LayoutProps<"/panel/local">) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col lg:mx-0 lg:grid lg:max-w-280 lg:flex-none lg:grid-cols-[minmax(0,2fr)_minmax(0,3.3fr)] lg:items-start lg:gap-x-7 lg:px-10 lg:py-9">
      <Suspense>
        <Pane className="gap-5 px-5 pt-5 pb-7 lg:p-0">
          <Title>Mi local</Title>
          <Suspense fallback={<Loading />}><Parts /></Suspense>
        </Pane>
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col lg:mt-15">{children}</div>
    </main>
  );
}

async function Parts() {
  const [{ shop }, local] = await Promise.all([getPanel(), loadLocal()]);
  const p = shop.program;
  const phones = local.phones.length;
  return (
    <nav aria-label="Mi local" className="flex flex-col gap-3">
      <RowLink href="/panel/local/empleados" icon="people" title="Empleados">{staffText(local.staff)}</RowLink>
      <RowLink href="/panel/local/celulares" icon="phone" title="Celulares conectados">
        {phones === 0 ? "Todavía ninguno" : phones === 1 ? "1 celular" : `${phones} celulares`}
      </RowLink>
      <RowLink href="/panel/local/cumple" icon="gift" title="Regalo de cumpleaños">
        {p.birthday_surprise ? "Una sorpresa" : p.birthday_reward_name ?? "Sin regalo"}
      </RowLink>
      <RowLink href="/panel/local/codigo" icon="key" title="Tu código">
        {local.hasCode ? "Te lo pedimos para ajustar sellos" : "Todavía no lo elegiste"}
      </RowLink>
    </nav>
  );
}

// "Sofi y Nico pueden usar el escáner"
function staffText(staff: PanelStaff[]): string {
  const names = staff.filter((s) => s.active && s.hasPin).map((s) => s.name);
  if (names.length === 0) return "Nadie puede usar el escáner todavía";
  if (names.length === 1) return `${names[0]} puede usar el escáner`;
  if (names.length > 3) return `${names.length} pueden usar el escáner`;
  return `${names.slice(0, -1).join(", ")} y ${names.at(-1)} pueden usar el escáner`;
}

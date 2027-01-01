import { Suspense } from "react";
import Link from "next/link";
import { heading, Icon } from "@/components/brand";
import { dateText, momentText } from "@/lib/dates";
import { loadLocal, type PanelPhone } from "@/lib/panel/data";
import { publicAddress } from "@/lib/public-address";
import { card, Empty, Loading, small, Subtitle, Title } from "../../ui";
import { BackLink, Pane } from "../../windows";
import { phoneName } from "./phone-text";

// The shop's phones that can use the scanner.
export default function PhonesLayout({ children }: LayoutProps<"/panel/local/celulares">) {
  return (
    <>
      <Suspense>
        <Pane className="gap-4.5 px-5 pt-5 pb-7 lg:p-0">
          <BackLink href="/panel/local">Mi local</BackLink>
          <Title className="text-[38px] lg:text-[34px]">Celulares conectados</Title>
          <p className="text-gris-tinta">Los que pueden sumar sellos y canjear premios.</p>
          <Suspense fallback={<Loading />}><Phones /></Suspense>
        </Pane>
      </Suspense>
      {children}
    </>
  );
}

async function Phones() {
  const { phones } = await loadLocal();
  return (
    <>
      {phones.length === 0 && <Empty title="Todavía no hay ninguno" />}
      {phones.map((p) => <Phone key={p.id} phone={p} />)}
      <section className="rounded-3xl bg-[#FFD9BF] px-4.5 py-4">
        <Subtitle>Conectar otro celular</Subtitle>
        <p className="mt-1.5">
          Abrí <strong className="wrap-anywhere">{publicAddress().replace("https://", "")}/escaner</strong> en ese celular y entrá una vez con tu
          email y tu contraseña.
        </p>
      </section>
    </>
  );
}

function Phone({ phone: p }: { phone: PanelPhone }) {
  const used = p.lastUsedAt && momentText(p.lastUsedAt);
  return (
    <section className={`${card} flex items-start gap-3.5 px-4.5 py-4`}>
      <Icon name="phone" size={30} />
      <div className="min-w-0 flex-1">
        <h2 className={`${heading} text-xl leading-tight font-bold break-words`}>{phoneName(p)}</h2>
        <p className="mt-1">{p.usedBy ? <>Lo está usando <strong>{p.usedBy}</strong></> : "Nadie está en turno"}</p>
        <p className={`mt-0.5 text-gris-tinta ${small}`}>
          {used && <>Se usó {used.charAt(0).toLowerCase() + used.slice(1)}<br /></>}
          Conectado el {dateText(p.connectedAt)}
        </p>
        <Link href={`/panel/local/celulares/${p.id}`} aria-label={`Desconectar ${phoneName(p)}`}
          className="mt-3 inline-flex min-h-11 items-center rounded-[14px] border-2 border-tinta px-4 text-base font-bold">Desconectar</Link>
      </div>
    </section>
  );
}

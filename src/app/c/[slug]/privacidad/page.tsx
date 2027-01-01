import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { birthdayText } from "@/lib/rewards";
import { loadWalletShop } from "@/lib/wallet/shop-data";
import { pageShades } from "@/lib/wallet/colors";
import { isSymbolName } from "@/lib/wallet/symbols";
import { Footer, headingFont, ShopHeader, ShopTheme } from "../parts";

// The shop's privacy policy: /c/cafe-demo/privacidad.
// FIRST VERSION, written to be reviewed by a lawyer before real shops use
// it (Argentina, Ley 25.326 de Protección de los Datos Personales).
// When the text changes, update LAST_UPDATED.

const LAST_UPDATED = "31/12/2026";

export const metadata = { title: "Política de privacidad" };

export default function PrivacyPage({ params }: PageProps<"/c/[slug]/privacidad">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-zinc-500">Cargando…</p>}>
      <Privacy params={params} />
    </Suspense>
  );
}

async function Privacy({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await params;
  const shop = /^[a-z0-9-]+$/.test(slug) ? await loadWalletShop(slug) : null;
  if (!shop || !isSymbolName(shop.card_symbol)) notFound();

  const p = shop.program;
  const places = shop.locations.map((l) => (l.address ? `${l.name} (${l.address})` : l.name));

  return (
    <ShopTheme shades={pageShades(shop.brand_color, shop.stamp_color)}>
      <ShopHeader name={shop.name} symbol={shop.card_symbol} />
      <main className="flex flex-col gap-6 px-6 pt-7 pb-4 text-[15px] leading-relaxed">
        <div>
          <h1 className={`${headingFont} text-[30px] leading-tight font-extrabold`}>Política de privacidad</h1>
          <p className="mt-1 text-sm text-(--muted)">Tarjeta de sellos de {shop.name} · Última actualización: {LAST_UPDATED}</p>
        </div>

        <Section title="Quién cuida tus datos">
          <p>
            <strong>{shop.name}</strong> es responsable de tus datos
            {places.length > 0 && <>: {places.join("; ")}</>}. La tarjeta funciona con <strong>Sellito</strong>,
            un servicio que guarda y procesa los datos por cuenta de {shop.name}, solo para lo que explicamos acá.
          </p>
        </Section>

        <Section title="Qué datos guardamos">
          <ul className="list-disc pl-5">
            <li>Tu nombre, tu WhatsApp y tu fecha de nacimiento.</li>
            <li>Tu email, si lo dejaste.</li>
            <li>Si aceptaste recibir novedades y promos.</li>
            <li>Tus sellos y premios: cuándo sumaste o canjeaste, y en qué local.</li>
          </ul>
        </Section>

        <Section title="Para qué los usamos">
          <ul className="list-disc pl-5">
            <li>Para tu tarjeta: sumar sellos, avisarte cuánto te falta y canjear premios.</li>
            <li>Para que recuperes tu tarjeta con tu WhatsApp y tu fecha de nacimiento.</li>
            {birthdayText(p) && <li>Para tu regalo de cumpleaños.</li>}
            <li>Para mandarte novedades y promos, <strong>solo si lo aceptaste</strong>. Cada mensaje te dice cómo dejar de recibirlos.</li>
          </ul>
          <p className="mt-2">No vendemos tus datos ni los usamos para otra cosa.</p>
        </Section>

        <Section title="Dónde se guardan">
          <p>
            En servidores de Supabase y Vercel en la Unión Europea (Frankfurt, Alemania), que la Argentina reconoce con un nivel
            adecuado de protección de datos. Si guardás la tarjeta en Google Wallet, Google recibe solo la tarjeta (sellos, premio y
            un código al azar), sin tu nombre ni tu WhatsApp.
          </p>
        </Section>

        <Section title="Cuánto tiempo">
          <p>
            Mientras uses tu tarjeta, o hasta que nos pidas que los borremos. Si nos lo pedís, borramos tu nombre, tu WhatsApp, tu
            fecha de nacimiento, tu email y cualquier otro dato que hayas dejado, y tu tarjeta deja de funcionar. En el historial
            del comercio quedan los sellos y premios que ya se dieron, sin ningún dato que diga que fueron tuyos.
          </p>
        </Section>

        <Section title="Tus derechos">
          <p>
            Podés pedir ver, corregir, actualizar o borrar tus datos, y dejar de recibir promos. Pedilo en caja en cualquier local
            de {shop.name} y lo hacemos sin costo.
          </p>
          <p className="mt-2 text-sm text-(--muted)">
            El titular de los datos personales tiene la facultad de ejercer el derecho de acceso a los mismos en forma gratuita a
            intervalos no inferiores a seis meses, salvo que se acredite un interés legítimo al efecto conforme lo establecido en el
            artículo 14, inciso 3 de la Ley Nº 25.326. La Agencia de Acceso a la Información Pública, en su carácter de Órgano de
            Control de la Ley Nº 25.326, tiene la atribución de atender las denuncias y reclamos que interpongan quienes resulten
            afectados en sus derechos por incumplimiento de las normas vigentes en materia de protección de datos personales.
          </p>
        </Section>

        <a href={`/c/${shop.slug}`} className="font-bold text-(--brand) underline">Volver a la tarjeta</a>
      </main>
      <Footer />
    </ShopTheme>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className={`${headingFont} mb-1.5 text-lg font-bold`}>{title}</h2>
      {children}
    </section>
  );
}

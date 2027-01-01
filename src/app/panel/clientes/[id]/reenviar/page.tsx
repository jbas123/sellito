import Link from "next/link";
import { Icon } from "@/components/brand";
import { LINK_DAYS, makeCardLink } from "@/lib/card-link";
import { firstName } from "@/lib/panel/texts";
import { publicAddress } from "@/lib/public-address";
import { formatPhoneAr } from "@/lib/signup/form";
import { buttonClass, small } from "../../../ui";
import { WindowPage } from "../window-page";
import { Window } from "../../../windows";
import { CopyLink } from "./copy-link";

// Sends the customer a personal link to their card, through the owner's
// own WhatsApp: we write the message, the owner taps send.
export default function ResendPage({ params }: PageProps<"/panel/clientes/[id]/reenviar">) {
  return (
    <WindowPage params={params}>
      {async ({ shop, customer: c, back }) => {
        const name = firstName(c.name);
        const link = `${publicAddress()}/t/${makeCardLink(c.id, c.phone)}`;
        const stamps = c.stamps === 0 ? "" : c.stamps === 1 ? ", con el sello que ya tenés" : `, con los ${c.stamps} sellos que ya tenés`;
        const intro = `Hola, ${name}. Te paso tu tarjeta de ${shop.name}${stamps}.`;
        const ask = "Abrí este link en tu celular y guardala:";
        const whatsapp = `https://wa.me/${c.phone.replace("+", "")}?text=${encodeURIComponent(`${intro}\n\n${ask}\n${link}`)}`;

        return (
          <Window title="Reenviar tarjeta" back={back} name={c.name} buttons={
            <>
              <p className={`text-center text-gris-tinta ${small}`}>Se abre tu WhatsApp con el mensaje escrito. Vos tocás enviar.</p>
              <CopyLink link={link} />
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={buttonClass("mandarina")}>
                <Icon name="send" size={22} />Abrir WhatsApp
              </a>
            </>
          }>
            <p className="text-gris-tinta">Le va a llegar este mensaje al <strong className="text-tinta">{formatPhoneAr(c.phone)}</strong>.</p>
            <div className="rounded-3xl rounded-bl-md bg-white p-4.5">
              <p>{intro}</p>
              <p className="mt-4">{ask}<br /><span className="line-clamp-1 break-all underline">{link}</span></p>
            </div>
            <p className={`text-gris-tinta ${small}`}>El link es solo para {name} y dura {LINK_DAYS} días. Sus sellos no cambian.</p>
            <p className={`rounded-[18px] bg-[#FFD9BF] px-4 py-3.5 ${small}`}>
              <strong>¿Está en el local?</strong> No hace falta reenviarla: que escanee el QR del mostrador y ponga su WhatsApp y su fecha de nacimiento.
            </p>
            <Link href={`${back}/editar`} className="flex min-h-11 items-center self-start text-base font-bold underline underline-offset-3 lg:text-[17px]">
              ¿Cambió de número? Corregilo antes
            </Link>
          </Window>
        );
      }}
    </WindowPage>
  );
}

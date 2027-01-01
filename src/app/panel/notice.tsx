"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/brand";

// The short message after doing something ("Listo, guardamos los
// cambios."). It arrives in the address (?aviso=...) and leaves by itself.
const MESSAGES: Record<string, string> = {
  guardado: "Listo, guardamos los cambios.",
  promos: "Promos apagadas.",
  borrado: "Listo, borramos sus datos.",
  ajuste: "Listo, ajustamos sus sellos.",
  cambio: "Sus sellos cambiaron recién. Miralos y probá de nuevo.",
  canje: "Listo, deshicimos el canje.",
  tarde: "Ese canje ya no se puede deshacer.",
  codigo: "Listo, guardamos tu código.",
  empleado: "Listo, ya puede usar el escáner.",
  pin: "Listo, guardamos el PIN.",
  apagado: "Listo, ya no puede usar el escáner.",
  desconectado: "Listo, desconectamos el celular.",
};

export function Notice() {
  const code = useSearchParams().get("aviso");
  const path = usePathname();
  const [closed, setClosed] = useState<string | null>(null);
  const text = code ? MESSAGES[code] : undefined;
  const open = text && closed !== path + code;

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      setClosed(path + code);
      // Clean address: reloading the page doesn't show it again.
      window.history.replaceState(null, "", path);
    }, 5000);
    return () => clearTimeout(timer);
  }, [open, path, code]);

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-4 z-30 flex justify-center px-4">
      {open && (
        <p className="flex items-center gap-2.5 rounded-[18px] bg-tinta px-5 py-3.5 text-[17px] font-bold text-crema shadow-lg">
          <Icon name="check" size={22} />{text}
        </p>
      )}
    </div>
  );
}

"use client";

import { Subtitle, buttonClass } from "./ui";

// If something can't be read (database or internet problem).
export default function PanelError() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 p-6 pt-[12dvh]">
      <Subtitle>No pudimos cargar esta pantalla</Subtitle>
      <p>Fijate si hay internet y probá de nuevo.</p>
      <button type="button" className={buttonClass("tinta")} onClick={() => window.location.reload()}>Probar de nuevo</button>
    </main>
  );
}

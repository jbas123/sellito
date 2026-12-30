"use client";

import { Actions, Button, Screen } from "./ui";

// If the scanner can't open (database or internet problem).
export default function ScannerError() {
  return (
    <Screen tone="crema">
      <main className="px-6 pt-[8dvh] text-center">
        <h1 className="font-(family-name:--font-heading) text-4xl font-extrabold">No pudimos abrir el escáner</h1>
        <p className="mt-3 text-lg">Fijate si hay internet y probá de nuevo.</p>
      </main>
      <Actions>
        <Button onClick={() => window.location.reload()}>Probar de nuevo</Button>
      </Actions>
    </Screen>
  );
}

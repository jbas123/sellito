import { connection } from "next/server";
import { Suspense } from "react";
import { loadScanner } from "@/lib/scanner/device";
import { ConnectView } from "./connect-view";
import { ScannerApp } from "./scanner-app";

// The staff scanner. The first time, the owner logs in on this phone;
// after that it always opens ready for the employees.
export default function ScannerPage() {
  return (
    <Suspense fallback={<p className="p-6 text-center text-lg">Abriendo el escáner…</p>}>
      <Scanner />
    </Suspense>
  );
}

async function Scanner() {
  await connection();
  const context = await loadScanner();
  return context ? <ScannerApp initial={context} /> : <ConnectView />;
}

// Shown when the link points to a shop that doesn't exist (or is off).
export default function ShopNotFound() {
  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col justify-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-bold">No encontramos este comercio</h1>
      <p className="text-zinc-600">Revisá el link o volvé a escanear el QR del local.</p>
    </main>
  );
}

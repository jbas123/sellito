import { signOut } from "../login/actions";

// A user who logs in but doesn't own any shop.
export default function NoShopPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-bold">Este usuario no tiene un comercio</h1>
      <p>El panel es solo para el dueño. Salí y entrá con el email que usás para tu comercio.</p>
      <form action={signOut}>
        <button type="submit" className="w-full rounded-lg bg-zinc-900 px-4 py-3 font-semibold text-white">Salir</button>
      </form>
    </main>
  );
}

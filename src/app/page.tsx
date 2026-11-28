import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-4xl font-bold">Sellito</h1>
      <p className="text-lg text-zinc-600">
        Tu tarjeta de sellos, ahora en el celular.
      </p>
      <Link
        href="/login"
        className="rounded-lg bg-zinc-900 px-5 py-3 font-semibold text-white"
      >
        Ingresar
      </Link>
    </main>
  );
}

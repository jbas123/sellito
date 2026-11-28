import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../login/actions";

// The owner's panel. For now it only shows which shop you belong to;
// the real dashboard comes in step 6.
export default function PanelPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      <h1 className="text-2xl font-bold">Tu panel</h1>
      {/* Reading the login cookie happens per request, so it goes inside Suspense. */}
      <Suspense fallback={<p className="text-zinc-500">Cargando…</p>}>
        <MyShops />
      </Suspense>
    </main>
  );
}

async function MyShops() {
  // Tells Next.js: build this part on every request, never ahead of time.
  // (Supabase checks the current time to know if your session expired.)
  await connection();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/login");

  // Thanks to RLS, this only returns rows from shops where you are staff.
  const { data: memberships, error } = await supabase
    .from("staff")
    .select("role, name, shops(name, slug)")
    .eq("user_id", auth.claims.sub);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-zinc-600">Ingresaste como {auth.claims.email}</p>

      {error && (
        <p className="text-red-600">No pudimos cargar tus datos. Probá de nuevo.</p>
      )}

      {memberships?.length === 0 && (
        <p className="text-zinc-600">Todavía no estás asociado a ningún comercio.</p>
      )}

      {memberships?.map((m) => {
        const shop = m.shops as unknown as { name: string; slug: string } | null;
        return (
          <div key={shop?.slug} className="rounded-xl border border-zinc-200 p-4">
            <p className="text-lg font-semibold">{shop?.name}</p>
            <p className="text-sm text-zinc-600">
              {m.role === "owner" ? "Dueño/a" : "Staff"} · {m.name}
            </p>
          </div>
        );
      })}

      <form action={signOut}>
        <button
          type="submit"
          className="rounded-lg border border-zinc-300 px-4 py-2 font-medium"
        >
          Cerrar sesión
        </button>
      </form>
    </div>
  );
}

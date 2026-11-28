import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Sellito</h1>
        <p className="text-zinc-600">Ingresá a tu panel</p>
      </div>
      <LoginForm />
    </main>
  );
}

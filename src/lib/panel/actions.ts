import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

// Shared by what the owner does in the panel (the "actions" files).

export const FAILED = "No pudimos hacerlo. Fijate si hay internet y probá de nuevo.";

// What a form shows after trying: the problem next to each box, and what
// the owner had typed.
export type FormState = {
  errors?: Partial<Record<"name" | "pin" | "code" | "password" | "product" | "form", string>>;
  values?: Record<string, string>;
};

// Everything in the panel is read again, and the owner goes to "path".
export function done(path: string): never {
  revalidatePath("/panel", "layout");
  redirect(path);
}

// What to say about the owner's code. Null = it was right.
export function codeProblem(answer: { status: string; attemptsLeft?: number }): string | null {
  switch (answer.status) {
    case "no_code":
      return "Todavía no elegiste tu código. Elegilo abajo.";
    case "wrong_code":
      return `Ese no es tu código. Te ${answer.attemptsLeft === 1 ? "queda 1 intento" : `quedan ${answer.attemptsLeft} intentos`}.`;
    case "locked":
      return "Demasiados intentos. Esperá 5 minutos y probá de nuevo.";
    default:
      return null;
  }
}

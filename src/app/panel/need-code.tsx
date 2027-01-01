import type { ReactNode } from "react";
import { loadLocal } from "@/lib/panel/data";
import { CodeForm } from "./local/codigo/code-form";

// For the windows that ask for the owner's code: without one yet, they
// first show "Elegí tu código", and after saving it the window itself.
// path = the window; back = the page behind it, and its name.
export async function NeedCode({ path, back, name, children }: { path: string; back: string; name: string; children: ReactNode }) {
  const { hasCode } = await loadLocal();
  return hasCode ? children : <CodeForm hasCode={false} next={path} back={back} name={name} />;
}

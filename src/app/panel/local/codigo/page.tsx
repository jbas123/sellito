import { Suspense } from "react";
import { loadLocal } from "@/lib/panel/data";
import { Loading } from "../../ui";
import { Fresh } from "../../windows";
import { codeReturn } from "../code-return";
import { CodeForm } from "./code-form";

// The owner's 4-digit code: choose it or change it.
export default function CodePage({ searchParams }: PageProps<"/panel/local/codigo">) {
  return <Suspense fallback={<Loading />}><Code searchParams={searchParams} /></Suspense>;
}

async function Code({ searchParams }: Pick<PageProps<"/panel/local/codigo">, "searchParams">) {
  const [{ volver }, { hasCode }] = await Promise.all([searchParams, loadLocal()]);
  const next = codeReturn(volver);
  return <Fresh><CodeForm hasCode={hasCode} next={next} back={next} name={next === "/panel/local" ? "Mi local" : "Volver"} /></Fresh>;
}

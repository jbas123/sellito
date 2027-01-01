import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { getPanel, loadCustomer, type PanelCustomer, type PanelShop } from "@/lib/panel/data";
import { Loading } from "../../ui";
import { Fresh } from "../../windows";

// What these windows do first: read the customer, or go back to the
// list if they are not there anymore.
export function WindowPage({ params, children }: {
  params: Promise<{ id: string }>;
  children: (data: { shop: PanelShop; customer: PanelCustomer; back: string }) => ReactNode | Promise<ReactNode>;
}) {
  return <Suspense fallback={<Loading />}><Content params={params}>{children}</Content></Suspense>;
}

async function Content({ params, children }: Parameters<typeof WindowPage>[0]) {
  const { id } = await params;
  const { shop } = await getPanel();
  const customer = await loadCustomer(id);
  if (!customer) redirect("/panel/clientes");
  return <Fresh>{await children({ shop, customer, back: `/panel/clientes/${customer.id}` })}</Fresh>;
}

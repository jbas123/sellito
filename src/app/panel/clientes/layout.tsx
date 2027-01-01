import { Suspense } from "react";
import { getPanel, loadCustomers } from "@/lib/panel/data";
import { customerRow } from "@/lib/panel/texts";
import { CustomerList, ListLoading } from "./customer-list";

// Customers. On a computer the list stays on the left and the customer
// opens on the right; on the phone each one is its own screen.
export default function CustomersLayout({ children }: LayoutProps<"/panel/clientes">) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col lg:mx-0 lg:grid lg:max-w-280 lg:flex-none lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start lg:gap-x-6 lg:px-10 lg:py-9">
      <Suspense>
        <Suspense fallback={<ListLoading />}><List /></Suspense>
      </Suspense>
      {children}
    </div>
  );
}

const FIRST = 20;

async function List() {
  const { shop } = await getPanel();
  const { total, people } = await loadCustomers("", FIRST);
  return <CustomerList initial={{ total, rows: people.map((c) => customerRow(shop.program, c)) }} step={FIRST} />;
}

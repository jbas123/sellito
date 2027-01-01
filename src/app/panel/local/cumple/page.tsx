import { Suspense } from "react";
import { getPanel } from "@/lib/panel/data";
import { Loading, Title } from "../../ui";
import { BackLink, Fresh } from "../../windows";
import { BirthdayForm } from "./birthday-form";

// The birthday gift: a product, a surprise, or none.
export default function BirthdayPage() {
  return (
    <div className="flex flex-1 flex-col gap-4.5 px-5 pt-5 pb-7 lg:p-0">
      <Suspense><BackLink href="/panel/local">Mi local</BackLink></Suspense>
      <Title className="text-[38px] lg:text-[34px]">Regalo de cumpleaños</Title>
      <Suspense fallback={<Loading />}><Birthday /></Suspense>
    </div>
  );
}

async function Birthday() {
  const { shop } = await getPanel();
  const p = shop.program;
  const mode = p.birthday_surprise ? "surprise" : p.birthday_reward_name ? "product" : "none";
  return <Fresh><BirthdayForm saved={{ mode, product: p.birthday_reward_name ?? "" }} color={shop.brand_color} /></Fresh>;
}

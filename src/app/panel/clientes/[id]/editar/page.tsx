import { formatPhoneAr } from "@/lib/signup/form";
import { WindowPage } from "../window-page";
import { EditForm } from "./edit-form";

export default function EditPage({ params }: PageProps<"/panel/clientes/[id]/editar">) {
  return (
    <WindowPage params={params}>
      {({ customer: c, back }) => {
        const [year = "", month = "", day = ""] = c.birthDate?.split("-") ?? [];
        return (
          <EditForm id={c.id} name={c.name} back={back}
            saved={{ name: c.name, phone: formatPhoneAr(c.phone), day, month, year, email: c.email ?? "" }} />
        );
      }}
    </WindowPage>
  );
}

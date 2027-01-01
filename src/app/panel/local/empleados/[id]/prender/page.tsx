import { firstName } from "@/lib/panel/texts";
import { turnStaffOn } from "../../../actions";
import { StaffForm } from "../../staff-form";
import { StaffWindow } from "../../staff-window";

export default function TurnOnPage({ params }: PageProps<"/panel/local/empleados/[id]/prender">) {
  return (
    <StaffWindow params={params} asksCode="prender">
      {(s, back) => (
        <StaffForm title={`¿Prender a ${firstName(s.name)}?`} back={back} name={s.name} button={`Prender a ${firstName(s.name)}`} action={turnStaffOn.bind(null, s.id)} boxes={["code"]}>
          <p className="text-gris-tinta">Vuelve a entrar al escáner con el mismo PIN. Si querés, después se lo cambiás.</p>
        </StaffForm>
      )}
    </StaffWindow>
  );
}

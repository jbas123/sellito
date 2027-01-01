import { renameStaff } from "../../../actions";
import { StaffForm } from "../../staff-form";
import { StaffWindow } from "../../staff-window";

export default function RenamePage({ params }: PageProps<"/panel/local/empleados/[id]/nombre">) {
  return (
    <StaffWindow params={params}>
      {(s, back) => <StaffForm title="Editar el nombre" back={back} name={s.name} button="Guardar" action={renameStaff.bind(null, s.id)} boxes={["name"]} savedName={s.name} />}
    </StaffWindow>
  );
}

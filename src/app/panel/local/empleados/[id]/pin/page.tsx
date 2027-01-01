import { setPin } from "../../../actions";
import { StaffForm } from "../../staff-form";
import { StaffWindow } from "../../staff-window";

export default function PinPage({ params }: PageProps<"/panel/local/empleados/[id]/pin">) {
  return (
    <StaffWindow params={params} asksCode="pin">
      {(s, back) => (
        <StaffForm title={`PIN nuevo para ${s.name}`} back={back} name={s.name} button="Guardar PIN" action={setPin.bind(null, s.id)} boxes={["pin", "code"]}>
          {s.hasPin && <p className="text-gris-tinta">El PIN anterior deja de andar. Si está en turno, sigue hasta que termine.</p>}
        </StaffForm>
      )}
    </StaffWindow>
  );
}

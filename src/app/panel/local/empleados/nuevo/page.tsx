import { Suspense } from "react";
import { NeedCode } from "../../../need-code";
import { Loading } from "../../../ui";
import { Fresh } from "../../../windows";
import { addStaff } from "../../actions";
import { StaffForm } from "../staff-form";

export default function NewStaffPage() {
  const back = "/panel/local/empleados";
  return (
    <Suspense fallback={<Loading />}>
      <Fresh><NeedCode path={`${back}/nuevo`} back={back} name="Empleados">
        <StaffForm title="Agregar empleado" back={back} name="Empleados" button="Agregar" action={addStaff} boxes={["name", "pin", "code"]} />
      </NeedCode></Fresh>
    </Suspense>
  );
}

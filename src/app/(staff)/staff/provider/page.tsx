import { requireStaffRole } from "../_lib/session";
import { StaffShell } from "../_ui/StaffShell";

export default async function Page() {
  const staff = await requireStaffRole("provider");
  return <StaffShell view="provider" staff={staff} />;
}

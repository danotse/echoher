import { requireStaffRole } from "../_lib/session";
import { StaffShell } from "../_ui/StaffShell";
import { OverdueReports } from "./OverdueReports";

export default async function Page() {
  const staff = await requireStaffRole("counselor");
  // TODO(owner-b): the queue / chat console from Dashboard.dc.html goes here too.
  return (
    <StaffShell view="counselor" staff={staff}>
      <OverdueReports counselorId={staff.id} />
    </StaffShell>
  );
}

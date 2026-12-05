import { redirect } from "next/navigation";
import { Card } from "@/components/ui";
import { getStaffIdentity, staffHome } from "../_lib/session";
import { StaffShell } from "../_ui/StaffShell";
import { ApplicationForm } from "./ApplicationForm";

// TODO(design): no frame for this screen. Uses the desktop Dashboard PNG as a reference.
export default async function Page() {
  const staff = await getStaffIdentity();
  if (staff) redirect(staffHome[staff.role]);

  return (
    <StaffShell view="apply">
      <Card className="w-full max-w-3xl md:p-7">
        <ApplicationForm />
      </Card>
    </StaffShell>
  );
}

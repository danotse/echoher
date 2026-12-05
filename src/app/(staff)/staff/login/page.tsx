import { redirect } from "next/navigation";
import { DemoAccounts } from "@/components/demo/DemoAccounts";
import { Card } from "@/components/ui";
import { getStaffIdentity, staffHome } from "../_lib/session";
import { StaffShell } from "../_ui/StaffShell";
import { LoginForm } from "./LoginForm";

// TODO(design): no frame for this screen. Uses the desktop Dashboard PNG as a reference.
export default async function Page() {
  const staff = await getStaffIdentity();
  if (staff) redirect(staffHome[staff.role]);

  return (
    <StaffShell view="login">
      <Card className="w-full max-w-lg md:p-7">
        <LoginForm />
      </Card>
      <DemoAccounts />
    </StaffShell>
  );
}

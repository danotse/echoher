import { getTranslations } from "next-intl/server";
import { CounselorConsole } from "./CounselorConsole";
import { requireStaffRole } from "../_lib/session";
import { StaffShell } from "../_ui/StaffShell";
import { OverdueReports } from "./OverdueReports";

export default async function Page() {
  const staff = await requireStaffRole("counselor");
  const t = await getTranslations("staff.counselor.console");
  return (
    <StaffShell view="counselor" staff={staff} title={t("heading")}>
      <CounselorConsole />
      <OverdueReports counselorId={staff.id} />
    </StaffShell>
  );
}

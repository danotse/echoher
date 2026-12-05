import { getTranslations } from "next-intl/server";
import { requireStaffRole } from "../_lib/session";
import { StaffShell } from "../_ui/StaffShell";
import { ProviderConsole } from "./ProviderConsole";
import { ReportInbox } from "./ReportInbox";

// TODO(design): Provider.dc.html is absent. Use the checked-in desktop Provider PNG.
export default async function Page() {
  const staff = await requireStaffRole("provider");
  const t = await getTranslations("staff.provider");
  return (
    <StaffShell view="provider" staff={staff} title={t("referralsTitle")} eyebrow={t("eyebrow")}>
      <ReportInbox />
      <ProviderConsole />
    </StaffShell>
  );
}

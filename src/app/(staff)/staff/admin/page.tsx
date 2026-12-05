import { getFormatter, getTranslations } from "next-intl/server";
import { Card, Eyebrow } from "@/components/ui";
import { isLocale } from "@/i18n/config";
import { loadAdminPanel } from "../_lib/applications";
import { StaffShell } from "../_ui/StaffShell";
import { CoordinatorPanel } from "./CoordinatorPanel";
import { ReviewActions } from "./ReviewActions";

// TODO(design): no frame for this screen. Uses the desktop Dashboard PNG as a reference.
export default async function Page() {
  const { identity, applications } = await loadAdminPanel();
  const [t, common, format] = await Promise.all([getTranslations("staff"), getTranslations("common"), getFormatter()]);

  return (
    <StaffShell view="admin" staff={identity}>
      <Card className="w-fit min-w-40 py-4">
        <p className="font-serif text-4xl leading-none text-accent-ink">{format.number(applications.length)}</p>
        <p className="mt-1 text-sm text-muted">{t("admin.pending")}</p>
      </Card>
      {applications.length === 0 ? (
        <Card><p className="text-muted">{t("admin.empty")}</p></Card>
      ) : (
        <ul className="grid gap-3">
          {applications.map((application) => (
            <li key={application.id}>
              <Card className="rounded-tile md:p-6">
                <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,auto)]">
                  <div className="min-w-0">
                    <Eyebrow tone="purple">{t("apply.pending")}</Eyebrow>
                    <h2 className="mt-1 wrap-anywhere font-serif text-2xl leading-tight">{application.fullName}</h2>
                    <p className="wrap-anywhere text-sm text-muted">{application.organization} · {application.email}</p>
                    <p className="mt-1 text-sm text-muted">
                      {application.languages.filter(isLocale).map((code) => common(`languages.${code}`)).join(" · ")}
                    </p>
                    <p className="mt-3 text-sm font-medium">{t("apply.credentials")}</p>
                    <p className="mt-1 wrap-anywhere whitespace-pre-wrap text-sm">{application.credentials}</p>
                  </div>
                  <div className="flex flex-col justify-between gap-3">
                    <p className="text-sm text-muted lg:text-right">
                      {t("admin.received", { date: format.dateTime(application.createdAt, { dateStyle: "medium" }) })}
                    </p>
                    <ReviewActions applicationId={application.id} />
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <CoordinatorPanel />
    </StaffShell>
  );
}

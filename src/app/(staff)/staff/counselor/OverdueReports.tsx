import { getLocale, getTranslations } from "next-intl/server";
import { Card, Eyebrow } from "@/components/ui";
import { isLocale } from "@/i18n/config";
import { orgName } from "@/lib/report/server";
import { overdueForCounselor } from "../_lib/coordinator";

// Overdue flag for her counselor (no contents): a report she sent that the organization has
// not opened within OVERDUE_MINUTES, so the counselor can follow up with her.
export async function OverdueReports({ counselorId }: { counselorId: string }) {
  const [t, localeValue] = await Promise.all([getTranslations("staff.counselorOverdue"), getLocale()]);
  const locale = isLocale(localeValue) ? localeValue : "en";
  const rows = await overdueForCounselor(counselorId);
  const coordinator = await getTranslations("staff.coordinator");
  return (
    <Card className={rows.length > 0 ? "rounded-tile border-2 border-accent md:p-6" : "rounded-tile md:p-6"}>
      <Eyebrow>{t("eyebrow")}</Eyebrow>
      <h2 className="mt-1 font-serif text-2xl leading-tight">{t("title")}</h2>
      <p className="mt-1 text-sm text-muted">{t("note")}</p>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{t("none")}</p>
      ) : (
        <ul className="mt-3 grid gap-2">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2 last:border-b-0">
              <span className="font-medium">{t("item", { handle: row.handle ?? "—", org: orgName({ name: row.organizationName }, locale) })}</span>
              <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold uppercase text-on-accent">
                {coordinator("waiting", { minutes: row.minutesWaiting })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

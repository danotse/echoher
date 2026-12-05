import { getLocale, getTranslations } from "next-intl/server";
import { Card, Eyebrow } from "@/components/ui";
import { isLocale } from "@/i18n/config";
import { orgName } from "@/lib/report/server";
import { cn } from "@/lib/utils";
import { loadCoordinator } from "../_lib/coordinator";
import { setOrganizationVerified } from "../_lib/organizations";
import { AddOrganizationForm } from "./AddOrganizationForm";

// Coordinator dashboard (Dashboard.dc.html desktop style): statuses and counts only.
const STATUSES = ["sent", "accepted", "in_progress", "meeting_booked", "completed", "declined", "withdrawn"] as const;

export async function CoordinatorPanel() {
  const [t, provider, r, localeValue] = await Promise.all([
    getTranslations("staff.coordinator"),
    getTranslations("staff.provider"),
    getTranslations("report"),
    getLocale(),
  ]);
  const locale = isLocale(localeValue) ? localeValue : "en";
  const { orgs, counts, overdue } = await loadCoordinator();
  const total = (status: string) => counts.filter((c) => c.status === status).reduce((n, c) => n + c.count, 0);
  const forOrg = (id: string | null) => counts.filter((c) => c.organizationId === id);
  const nameOf = (id: string | null) => {
    const o = orgs.find((x) => x.id === id);
    return o ? orgName(o, locale) : t("unaddressed");
  };

  return (
    <section aria-labelledby="coordinator-title" className="mt-4 grid gap-4">
      <header className="px-1">
        <Eyebrow tone="muted">{t("eyebrow")}</Eyebrow>
        <h2 id="coordinator-title" className="mt-1 font-serif text-3xl leading-tight">{t("title")}</h2>
      </header>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        <Card className={cn("rounded-tile py-4", overdue.length > 0 && "border-2 border-accent")}>
          <p className="font-serif text-4xl leading-none text-accent-ink">{overdue.length}</p>
          <p className="mt-1 text-sm text-muted">{t("overdue")}</p>
        </Card>
        {STATUSES.map((s) => (
          <Card key={s} className="rounded-tile py-4">
            <p className="font-serif text-4xl leading-none text-fg">{total(s)}</p>
            <p className="mt-1 text-sm text-muted">{provider(`status.${s}`)}</p>
          </Card>
        ))}
      </div>

      <Card className="rounded-tile md:p-6">
        <Eyebrow>{t("overdueTitle")}</Eyebrow>
        {overdue.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t("overdueNone")}</p>
        ) : (
          <ul className="mt-2 grid gap-2">
            {overdue.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2 last:border-b-0">
                <span className="font-medium">{nameOf(o.organizationId)}</span>
                <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold uppercase text-on-accent">
                  {t("waiting", { minutes: o.minutesWaiting })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="rounded-tile md:p-6">
        <Eyebrow tone="purple">{t("organizations")}</Eyebrow>
        <ul className="mt-2 grid gap-1">
          {orgs.map((o) => {
            const rows = forOrg(o.id);
            return (
              <li key={o.id} className="grid gap-2 border-b border-line py-3 last:border-b-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] lg:items-center">
                <div>
                  <p className="font-serif text-xl leading-tight">{orgName(o, locale)}</p>
                  <p className="text-sm text-muted">
                    {r(`orgTypes.${o.type}`)} · {o.verified ? t("verified") : t("notVerified")}
                    {o.isDemo ? ` · ${t("demo")}` : ""}
                  </p>
                </div>
                <p className="text-sm text-muted">
                  {rows.length === 0 ? t("noItems") : rows.map((c) => `${provider(`status.${c.status}`)} ${c.count}`).join(" · ")}
                </p>
                <form action={setOrganizationVerified}>
                  <input type="hidden" name="id" value={o.id} />
                  <input type="hidden" name="verified" value={o.verified ? "false" : "true"} />
                  <button type="submit" className="min-h-11 rounded-full bg-sunken px-4 text-sm font-semibold text-accent-ink">
                    {o.verified ? t("unverify") : t("verify")}
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="rounded-tile md:p-6">
        <Eyebrow tone="green">{t("add")}</Eyebrow>
        <div className="mt-3"><AddOrganizationForm /></div>
      </Card>
    </section>
  );
}

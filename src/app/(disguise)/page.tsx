import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ethiopianDayOf } from "@/lib/ethiopian-date";

// Ken calendar disguise. Tapping today's date is the secret entry.
// TODO(design): build the full calendar from Main.dc.html; send first-timers to setup, others to unlock.
export default async function DisguiseHome() {
  const t = await getTranslations("disguise");
  const common = await getTranslations("common");
  const today = ethiopianDayOf(new Date());
  const months = common.raw("calendar.months") as string[];

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl">{t("title")}</h1>
      <p className="text-muted">
        {months[today.month - 1]} {today.year}
      </p>
      <Link
        href="/kitchen"
        aria-label={t("today")}
        className="flex size-16 items-center justify-center rounded-full border border-border text-2xl"
      >
        {today.day}
      </Link>
    </main>
  );
}

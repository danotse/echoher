"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import am from "@/content/am/recipes.json";
import en from "@/content/en/recipes.json";
import { Card, Eyebrow } from "@/components/ui";
import type { EthiopianDate } from "@/lib/ethiopian-date";

// TODO(design): no frame for the recipes disguise home; built from Card + the Setup recipe tile.
// TODO(decide): secret entry mirrors the calendar: tap today's date.
export function RecipesHome({ today, empty = false }: { today: EthiopianDate; empty?: boolean }) {
  const t = useTranslations("disguise");
  const common = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const recipes = locale === "en" ? en : am;
  const months = common.raw("calendar.months") as string[];

  return (
    <main className="mx-auto flex w-full max-w-[430px] flex-1 flex-col gap-3.5 px-4 pb-6 pt-[30px]">
      <header className="flex items-center justify-between px-2">
        <p className="text-[15px] text-muted">{t("recipes.appLabel")}</p>
        <button
          type="button"
          onClick={empty ? undefined : () => router.push("/kitchen")}
          className="flex h-10 items-center rounded-full bg-surface px-4 text-[15px] text-fg"
        >
          {t("recipes.today", { month: months[today.month - 1], day: today.day })}
        </button>
      </header>
      {recipes.map((r) => (
        <Card key={r.id}>
          <div className="flex items-center gap-4">
            <div className="flex size-20 shrink-0 flex-col items-center justify-center rounded-tile bg-honey">
              <span className="font-ethiopic text-2xl text-honey-ink">{r.geez}</span>
            </div>
            <div>
              <h2 className="font-serif text-xl text-fg">{r.name}</h2>
              <p className="text-[15px] text-muted">{t("recipes.minutes", { count: r.minutes })}</p>
            </div>
          </div>
          <Eyebrow tone="muted" className="mt-4">
            {t("recipes.ingredients")}
          </Eyebrow>
          <ul className="mt-2 list-disc pl-5 text-[15px] text-fg">
            {r.ingredients.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Card>
      ))}
    </main>
  );
}

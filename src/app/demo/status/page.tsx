import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { SimulatedBadge } from "@/components/safety";
import { Card, Eyebrow } from "@/components/ui";
import { FEATURES } from "@/lib/features";

/**
 * Feature status for judges (CLAUDE.md §4), rendered straight from src/lib/features.ts so the
 * two never drift. Notes are judge-facing English by design.
 * TODO(design): no frame for this screen; built from Card, Eyebrow and SimulatedBadge.
 */
export default async function DemoStatus() {
  const t = await getTranslations("demo.status");
  const ussd = await getTranslations("demo.ussd");
  const real = FEATURES.filter((f) => f.status === "real").length;

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-3.5 px-4 pb-10 pt-[22px]">
      <Card tone="hero" className="rounded-[32px]">
        <Eyebrow tone="purple">{t("counts", { real, simulated: FEATURES.length - real })}</Eyebrow>
        <h1 className="mt-2 font-serif text-[33px] leading-[1.08] text-fg">{t("title")}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted-strong">{t("intro")}</p>
        <Link href="/demo/ussd" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold text-accent-ink">
          {ussd("title")} <SimulatedBadge />
        </Link>
      </Card>

      <Card className="overflow-x-auto py-2">
        <table className="w-full border-collapse text-left text-[15px]">
          <thead>
            <tr className="border-b border-line text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              <th scope="col" className="py-3 pr-4">{t("feature")}</th>
              <th scope="col" className="py-3 pr-4">{t("status")}</th>
              <th scope="col" className="py-3">{t("note")}</th>
            </tr>
          </thead>
          <tbody>
            {FEATURES.map((f) => (
              <tr key={f.id} className="border-b border-line align-top last:border-b-0">
                <th scope="row" className="py-3 pr-4 font-semibold text-fg">{f.name}</th>
                <td className="py-3 pr-4">
                  {f.status === "real" ? (
                    <span className="inline-flex items-center rounded-full bg-green-soft px-2 py-0.5 text-xs font-semibold uppercase tracking-[0.1em] text-green">
                      {t("real")}
                    </span>
                  ) : (
                    <SimulatedBadge />
                  )}
                </td>
                <td className="py-3 text-muted">{f.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </main>
  );
}

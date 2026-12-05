import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { SimulatedBadge } from "@/components/safety";
import { FEATURES } from "@/lib/features";

// TODO(design): no frame for this screen.
export default async function DemoStatus() {
  const t = await getTranslations("demo.status");
  const ussd = await getTranslations("demo.ussd");
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-10 md:px-8 lg:max-w-7xl">
      <h1 className="text-3xl">{t("title")}</h1>
      <Link href="/demo/ussd" className="underline">
        {ussd("title")}
      </Link>
      <table className="w-full border-collapse text-left md:table-fixed md:[&_td]:wrap-anywhere">
        <thead>
          <tr className="border-b border-border">
            <th className="py-2 pr-4">{t("feature")}</th>
            <th className="py-2 pr-4">{t("status")}</th>
            <th className="py-2">{t("note")}</th>
          </tr>
        </thead>
        <tbody>
          {FEATURES.map((f) => (
            <tr key={f.id} className="border-b border-border align-top">
              <td className="py-2 pr-4">{f.name}</td>
              <td className="py-2 pr-4">
                {f.status === "real" ? t("real") : <SimulatedBadge />}
              </td>
              <td className="py-2 text-muted">{f.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}

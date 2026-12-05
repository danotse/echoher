import { useTranslations } from "next-intl";
import { CRISIS_CONTACTS } from "@/lib/crisis";

// TODO(design): match Failsafe.dc.html once docs/design/ is in the repo.
export function CrisisCard() {
  const t = useTranslations("crisis");
  return (
    <section role="alert" aria-labelledby="crisis-title" className="rounded-xl border border-border bg-surface p-4">
      <h2 id="crisis-title" className="text-xl">
        {t("title")}
      </h2>
      <ul className="mt-3 flex flex-col gap-2">
        {CRISIS_CONTACTS.map((c) => (
          <li key={c.id}>
            <a
              href={`tel:${c.tel}`}
              aria-label={t("call", { number: c.number })}
              className="flex min-h-12 items-center justify-between gap-4 rounded-lg border border-border px-4"
            >
              <span>{t(c.id)}</span>
              <span className="text-lg">{c.number}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

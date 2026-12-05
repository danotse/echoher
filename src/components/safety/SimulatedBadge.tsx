import { useTranslations } from "next-intl";

// Marks a simulated feature so judges can tell it from a real one (CLAUDE.md §4).
// TODO(design): use the "Demo" label style from the design system once its CSS is in the repo.
export function SimulatedBadge() {
  const t = useTranslations("common");
  return (
    <span className="inline-flex items-center rounded-full bg-purple-soft px-2 py-0.5 text-xs font-semibold uppercase tracking-[0.1em] text-purple">
      {t("demo")}
    </span>
  );
}

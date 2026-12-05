import { useTranslations } from "next-intl";

// Marks a simulated feature so judges can tell it from a real one (CLAUDE.md §4).
// TODO(design): use the "Demo" label style from the design system.
export function SimulatedBadge() {
  const t = useTranslations("common");
  return (
    <span className="inline-flex items-center rounded-full border border-border px-2 text-xs text-muted">
      {t("demo")}
    </span>
  );
}

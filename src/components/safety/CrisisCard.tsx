import { useTranslations } from "next-intl";
import { CRISIS_CONTACTS } from "@/lib/crisis";
import { cn } from "@/lib/utils";

function PhoneIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M6.6 3.5h2.6l1.4 4-2 1.3a12 12 0 0 0 6.6 6.6l1.3-2 4 1.4v2.6a2 2 0 0 1-2.2 2A17 17 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z" />
    </svg>
  );
}

const STYLE = {
  helpline: { card: "bg-surface", eyebrow: "text-accent-eyebrow", number: "text-fg", sub: "text-muted", call: "bg-accent-gradient text-on-accent" },
  police: { card: "bg-ink-card", eyebrow: "text-on-ink-eyebrow", number: "text-surface", sub: "text-on-ink-muted", call: "bg-surface text-fg" },
  legalAid: { card: "bg-surface", eyebrow: "text-accent-eyebrow", number: "text-fg", sub: "text-muted", call: "bg-sunken text-fg" },
} as const;

const LABEL = {
  helpline: { eyebrow: "hotlineEyebrow", sub: "hotlineSub" },
  police: { eyebrow: "policeEyebrow", sub: "policeSub" },
  legalAid: { eyebrow: "legalEyebrow", sub: "legalSub" },
} as const;

/**
 * The three numbers (safety rule 9), styled as in Failsafe.dc.html.
 * NOTE(design-conflict): the design shows only 7711 and 991; rule 9 also requires EWLA,
 * so it gets a third card in the 7711 style with a quieter call button.
 */
export function CrisisCard({ className }: { className?: string }) {
  const t = useTranslations("crisis");
  return (
    <section aria-label={t("title")} className={cn("flex flex-col gap-3.5", className)}>
      {CRISIS_CONTACTS.map((c) => {
        const s = STYLE[c.id];
        const big = c.id !== "legalAid";
        return (
          <div key={c.id} className={cn("flex items-center justify-between gap-4 rounded-card px-5 py-6", s.card)}>
            <div className="min-w-0">
              <p className={cn("text-xs font-semibold uppercase tracking-[0.14em]", s.eyebrow)}>{t(LABEL[c.id].eyebrow)}</p>
              <p className={cn("mt-1 font-serif leading-none", big ? "text-[76px]" : "text-[30px]", s.number)}>{c.number}</p>
              <p className={cn("mt-3 text-base", s.sub)}>{t(LABEL[c.id].sub)}</p>
            </div>
            <a
              href={`tel:${c.tel}`}
              aria-label={t("call", { number: c.number })}
              className={cn("flex size-14 shrink-0 items-center justify-center rounded-full", s.call)}
            >
              <PhoneIcon />
            </a>
          </div>
        );
      })}
    </section>
  );
}

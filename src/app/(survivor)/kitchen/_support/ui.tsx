"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Card, Eyebrow } from "@/components/ui";
import { ethiopianDayOf, toEthiopian } from "@/lib/ethiopian-date";
import { useLearningOffline } from "@/lib/offline/useLearningOffline";
import { cn } from "@/lib/utils";
import { LearningBack, learningHero } from "../_learning/controls";

export const quietAction = "inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-sunken px-4 text-center text-sm font-semibold text-accent-ink";

export function OfflineBootstrap() {
  useLearningOffline();
  return null;
}

export function SupportHeading({
  eyebrow, title, intro, tone = "slate", backHref = "/kitchen/help",
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  tone?: "slate" | "purple" | "orange";
  backHref?: string;
}) {
  const orange = tone === "orange";
  const heading = (
    <>
      <LearningBack href={backHref} orange={orange} />
      <Eyebrow tone={orange ? "accent" : tone} className={cn("mt-5", orange && "text-on-accent")}>{eyebrow}</Eyebrow>
      <h1 className="mt-2 font-serif text-[33px] leading-[1.08]">{title}</h1>
      {intro && <p className={cn("mt-3.5 leading-relaxed", !orange && "text-muted-strong")}>{intro}</p>}
    </>
  );

  if (orange) return <header className={learningHero}>{heading}</header>;
  if (intro) return <Card tone="hero" className="rounded-[32px] pb-6">{heading}</Card>;
  return <header className="pb-1">{heading}</header>;
}

export function useSupportDate() {
  const t = useTranslations("common");
  return (value: string) => {
    const [year, month, day] = value.slice(0, 10).split("-").map(Number);
    const date = value.length === 10
      ? toEthiopian({ year, month, day })
      : ethiopianDayOf(new Date(value));
    const months = t.raw("calendar.months") as string[];
    return `${months[date.month - 1]} ${date.day}, ${date.year}`;
  };
}

export function GuideNote({ review }: { review: { reviewer: string; reviewedAt: string } | null }) {
  const t = useTranslations("rights");
  const formatDate = useSupportDate();
  return (
    <p className="mt-auto pt-5 text-center text-sm text-muted">
      {t("disclaimer")}{" "}
      {review ? t("reviewed", { reviewer: review.reviewer, date: formatDate(review.reviewedAt) }) : t("pending")}
    </p>
  );
}

export function ChoicePill({ children, selected, onClick }: {
  children: ReactNode;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick}
      className={cn("min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium",
        selected ? "border-fg bg-fg text-on-accent" : "border-border bg-hero text-fg")}>
      {children}
    </button>
  );
}

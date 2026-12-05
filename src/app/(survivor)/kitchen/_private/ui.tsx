"use client";

import type { ReactNode } from "react";
import { Card, Eyebrow } from "@/components/ui";
import { LearningBack } from "../_learning/controls";

export function PrivateHeading({ eyebrow, title, intro, tone, children }: {
  eyebrow: string;
  title: string;
  intro?: string;
  tone?: "accent" | "green" | "slate";
  children?: ReactNode;
}) {
  return (
    <Card tone="hero" className="rounded-[32px] p-5 pb-6">
      <LearningBack href="/kitchen" />
      <Eyebrow tone={tone} className="mt-5">{eyebrow}</Eyebrow>
      <h1 className="mt-2 font-serif text-[33px] leading-[1.08]">{title}</h1>
      {intro && <p className="mt-3.5 text-[15px] leading-relaxed text-muted-strong">{intro}</p>}
      {children}
    </Card>
  );
}

export const inputStyle = "min-h-11 w-full rounded-xl border border-border bg-hero px-3 py-2 text-base text-fg";
export const quietPill = "inline-flex min-h-11 items-center justify-center rounded-full bg-sunken px-4 text-sm font-semibold text-fg";

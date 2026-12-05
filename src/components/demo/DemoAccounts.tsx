"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Card, Eyebrow } from "@/components/ui";
import accounts from "@/content/demo-accounts.json";

// TODO(design): no frame for judge access; reuse the existing Home cards.
// These synthetic credentials are intentionally public, as requested for judging.
export function DemoAccounts() {
  const t = useTranslations("home.demoAccess");

  return (
    <Card aria-labelledby="demo-access-title">
      <Eyebrow tone="purple">{t("eyebrow")}</Eyebrow>
      <h2 id="demo-access-title" className="mt-2 font-serif text-[28px] leading-tight">{t("title")}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">{t("intro")}</p>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <Card as="div" tone="hero" className="p-4">
          <h3 className="font-serif text-xl">{t("survivor.title")}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">{t("survivor.entry")}</p>
          <dl className="mt-3 grid gap-2 text-sm">
            <div><dt className="text-muted">{t("handle")}</dt><dd className="mt-1 select-all font-mono wrap-anywhere">{accounts.survivor.handle}</dd></div>
            <div><dt className="text-muted">{t("phrase")}</dt><dd className="mt-1 select-all font-mono wrap-anywhere">{accounts.survivor.phrase}</dd></div>
          </dl>
          <p className="mt-3 text-sm leading-relaxed">{t("survivor.sees")}</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">{t("survivor.local")}</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">{t("survivor.limitation")}</p>
          <Link href="/kitchen/key" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-accent-ink underline">{t("survivor.link")}</Link>
        </Card>
        {accounts.staff.map((account) => (
          <Card key={account.role} as="div" tone="hero" className="p-4">
            <h3 className="font-serif text-xl">{t(`${account.role}.title`)}</h3>
            <dl className="mt-3 grid gap-2 text-sm">
              <div><dt className="text-muted">{t("email")}</dt><dd className="mt-1 select-all font-mono wrap-anywhere">{account.email}</dd></div>
              <div><dt className="text-muted">{t("password")}</dt><dd className="mt-1 select-all font-mono wrap-anywhere">{account.password}</dd></div>
            </dl>
            <p className="mt-3 text-sm leading-relaxed">{t(`${account.role}.sees`)}</p>
            <div className="mt-3 flex flex-wrap gap-x-4">
              <Link href="/staff/login" className="inline-flex min-h-11 items-center text-sm font-semibold text-accent-ink underline">{t("login")}</Link>
              <Link href={account.dashboard} className="inline-flex min-h-11 items-center text-sm font-semibold text-accent-ink underline">{t("dashboard")}</Link>
            </div>
          </Card>
        ))}
      </div>
      <Link href="/demo/status" className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-accent-ink underline">{t("featureStatus")}</Link>
    </Card>
  );
}

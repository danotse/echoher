"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { Button, Eyebrow } from "@/components/ui";
import { locales } from "@/i18n/config";
import { applyForStaff } from "../_lib/actions";
import { FormError, StaffField, staffFieldClass } from "../_ui/fields";

export function ApplicationForm() {
  const t = useTranslations("staff");
  const common = useTranslations("common");
  const [state, action, busy] = useActionState(applyForStaff, {});

  if (state.submitted) {
    return (
      <div className="grid gap-2" role="status">
        <Eyebrow tone="purple">{t("apply.pending")}</Eyebrow>
        <p>{t("apply.receipt")}</p>
        <Link href="/staff/login" className="flex min-h-11 items-center text-sm font-semibold text-accent-ink">{t("login.title")}</Link>
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <StaffField label={t("apply.fullName")} name="fullName" autoComplete="name" maxLength={120} required />
        <StaffField label={t("apply.organization")} name="organization" autoComplete="organization" maxLength={160} required />
        <StaffField label={t("email")} name="email" type="email" autoComplete="email" maxLength={254} required />
        <StaffField label={t("password")} name="password" type="password" autoComplete="new-password"
          minLength={8} maxLength={128} aria-describedby="staff-password-hint" required />
      </div>
      <p id="staff-password-hint" className="-mt-2 text-sm text-muted">{t("apply.passwordHint")}</p>
      <fieldset>
        <legend className="text-sm font-medium">{t("apply.languages")}</legend>
        <div className="flex flex-wrap gap-x-4">
          {locales.map((code) => (
            <label key={code} className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" name="languages" value={code} className="size-4 accent-accent" />
              {common(`languages.${code}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="grid gap-1.5 text-sm font-medium">
        {t("apply.credentials")}
        <textarea name="credentials" rows={4} maxLength={1500} required className={staffFieldClass} />
      </label>
      {state.error && <FormError>{t(`apply.errors.${state.error}`)}</FormError>}
      <Button type="submit" disabled={busy} className="sm:w-fit">{t(busy ? "apply.busy" : "apply.submit")}</Button>
    </form>
  );
}

"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { Button } from "@/components/ui";
import { signInStaff } from "../_lib/actions";
import { FormError, StaffField } from "../_ui/fields";

export function LoginForm() {
  const t = useTranslations("staff");
  const [state, action, busy] = useActionState(signInStaff, {});

  return (
    <form action={action} className="flex flex-col gap-4">
      <StaffField label={t("email")} name="email" type="email" autoComplete="username" maxLength={254} required />
      <StaffField label={t("password")} name="password" type="password" autoComplete="current-password" maxLength={128} required />
      {state.error && <FormError>{t(`login.errors.${state.error}`)}</FormError>}
      <Button type="submit" disabled={busy}>{t(busy ? "login.busy" : "login.submit")}</Button>
      <Link href="/staff/apply" className="mx-auto flex min-h-11 items-center text-sm font-semibold text-accent-ink">{t("apply.title")}</Link>
    </form>
  );
}

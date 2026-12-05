"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { Button } from "@/components/ui";
import { reviewStaffApplication } from "../_lib/actions";
import { FormError } from "../_ui/fields";

export function ReviewActions({ applicationId }: { applicationId: string }) {
  const t = useTranslations("staff.admin");
  const [state, action, busy] = useActionState(reviewStaffApplication, {});

  return (
    <form action={action} className="grid gap-2" aria-label={t("review")}>
      <input type="hidden" name="applicationId" value={applicationId} />
      <Button type="submit" name="decision" value="counselor" disabled={busy}>{t("counselor")}</Button>
      <Button type="submit" name="decision" value="provider" variant="outline" disabled={busy}>{t("provider")}</Button>
      <button type="submit" name="decision" value="reject" disabled={busy} className="min-h-11 rounded-full bg-sunken px-4 text-sm font-semibold text-fg disabled:opacity-50">
        {t("reject")}
      </button>
      {state.error && <FormError>{t(`errors.${state.error}`)}</FormError>}
    </form>
  );
}

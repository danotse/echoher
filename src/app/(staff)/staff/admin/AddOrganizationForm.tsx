"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { Button } from "@/components/ui";
import { OrganizationTypeSchema } from "@/lib/contracts";
import { addOrganization } from "../_lib/organizations";
import { FormError, StaffField, staffFieldClass } from "../_ui/fields";

export function AddOrganizationForm() {
  const t = useTranslations("staff.coordinator");
  const r = useTranslations("report");
  const [state, action, busy] = useActionState(addOrganization, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <StaffField label={t("nameEn")} name="nameEn" required minLength={2} maxLength={120} />
      <label className="grid gap-1 text-sm font-medium">
        {t("type")}
        <select name="type" className={staffFieldClass} defaultValue="legal_aid">
          {OrganizationTypeSchema.options.map((o) => (
            <option key={o} value={o}>{r(`orgTypes.${o}`)}</option>
          ))}
        </select>
      </label>
      <StaffField label={t("nameAm")} name="nameAm" maxLength={120} />
      <StaffField label={t("nameOm")} name="nameOm" maxLength={120} />
      <div className="sm:col-span-2">
        <Button type="submit" disabled={busy} className="sm:w-auto sm:px-6">{t("addButton")}</Button>
        {state.ok ? <p role="status" className="mt-2 text-sm text-green">{t("added")}</p> : null}
        {state.error ? <div className="mt-2"><FormError>{t(`errors.${state.error}`)}</FormError></div> : null}
      </div>
    </form>
  );
}

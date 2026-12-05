import type { InputHTMLAttributes, ReactNode } from "react";

export const staffFieldClass = "w-full rounded-xl border border-border bg-hero px-3.5 py-2.5 text-base text-fg";

export function StaffField({ label, ...input }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  return (
    <label className="grid min-w-0 gap-1.5 text-sm font-medium">
      {label}
      <input {...input} className={`min-h-11 ${staffFieldClass}`} />
    </label>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return <p role="alert" className="rounded-xl bg-accent-soft px-3 py-2 text-sm text-accent-ink">{children}</p>;
}

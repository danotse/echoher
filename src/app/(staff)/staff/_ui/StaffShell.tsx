import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Card, Eyebrow, Rings } from "@/components/ui";
import { cn } from "@/lib/utils";
import { signOutStaff } from "../_lib/actions";
import { staffHome, type StaffRole } from "../_lib/session";

type View = "login" | "apply" | StaffRole;

export async function StaffShell({ view, children, staff, title, eyebrow }: {
  view: View;
  children?: ReactNode;
  staff?: { name: string; role: StaffRole };
  title?: string;
  eyebrow?: string;
}) {
  const t = await getTranslations("staff");
  const links = staff
    ? [{ view: staff.role, href: staffHome[staff.role], title: t(`${staff.role}.title`) }]
    : [
        { view: "login", href: "/staff/login", title: t("login.title") },
        { view: "apply", href: "/staff/apply", title: t("apply.title") },
      ];

  return (
    <div className="mx-auto grid w-full max-w-[1440px] flex-1 content-start gap-5 px-4 py-6 md:grid-cols-[220px_minmax(0,1fr)] md:px-6 lg:gap-8 xl:max-w-[1680px] xl:px-8 md:[&_p]:max-w-[75ch]">
      <Card as="div" tone="hero" className="self-start rounded-[30px] p-4 md:sticky md:top-6">
        <aside className="flex flex-col gap-5 md:min-h-[calc(100dvh-80px)]">
          <div className="flex items-center gap-3 px-2 pt-2">
            <Rings className="size-11 shrink-0 [&>span]:size-7 [&>span>span]:size-2.5" />
            <div>
              <p className="font-serif text-2xl leading-none">{t("brand")}</p>
              <p className="mt-0.5 text-sm text-muted">{t("workspace")}</p>
            </div>
          </div>
          <nav aria-label={t("workspace")} className="flex flex-wrap gap-1.5 md:flex-col">
            {links.map((link) => (
              <Link key={link.href} href={link.href} aria-current={view === link.view ? "page" : undefined}
                className={cn("flex min-h-11 items-center rounded-full px-4 text-sm", view === link.view && "bg-surface font-semibold text-accent-ink")}>
                {link.title}
              </Link>
            ))}
          </nav>
          {staff && (
            <div className="mt-auto rounded-tile bg-surface p-4">
              <p className="wrap-anywhere font-semibold">{staff.name}</p>
              <form action={signOutStaff}>
                <button type="submit" className="mt-1 min-h-11 text-sm font-semibold text-accent-ink">{t("signOut")}</button>
              </form>
            </div>
          )}
        </aside>
      </Card>
      <main className="flex min-w-0 flex-col gap-5 py-1">
        <header className="px-1">
          <Eyebrow tone="muted">{eyebrow ?? t("workspace")}</Eyebrow>
          <h1 className="mt-1 font-serif text-4xl leading-[1.1] md:text-[42px]">{title ?? t(`${view}.title`)}</h1>
        </header>
        {children}
      </main>
    </div>
  );
}

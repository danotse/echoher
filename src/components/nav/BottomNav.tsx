"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMyReports } from "@/lib/report/client";
import { cn } from "@/lib/utils";
import { NavIcon } from "./icons";
import { navHidden, sectionOf, TABS } from "./sections";

/** Bottom navigation from the designs: the current section is a filled pill with its label. */
export function BottomNav() {
  const pathname = usePathname();
  const t = useTranslations("common.nav");
  const { anyChanged } = useMyReports(false);
  if (navHidden(pathname)) return null;
  const active = sectionOf(pathname);

  return (
    <>
      {/* Keeps the last content clear of the fixed bar. */}
      <div aria-hidden className="h-24 shrink-0" />
      <nav aria-label={t("label")} className="fixed inset-x-0 bottom-5 z-40 mx-auto w-full max-w-[430px] px-4 md:max-w-[720px] md:px-6">
        <ul className="flex items-center justify-between rounded-full bg-surface p-2.5 shadow-nav">
          {TABS.map(({ section, href }) => {
            const current = section === active;
            return (
              <li key={section}>
                <Link
                  href={href}
                  aria-current={current ? "page" : undefined}
                  aria-label={t(section)}
                  className={cn(
                    "relative flex h-12 items-center justify-center gap-2 rounded-full",
                    current ? "bg-accent-gradient px-5 text-on-accent" : "w-12 text-fg",
                  )}
                >
                  <NavIcon name={section} />
                  {current ? <span className="text-[17px] font-semibold">{t(section)}</span> : null}
                  {section === "help" && anyChanged && !current ? (
                    <span aria-hidden className="absolute right-2 top-2 size-2.5 rounded-full bg-accent" />
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

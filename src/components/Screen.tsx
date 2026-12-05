import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import type { MessageFeature } from "@/i18n/config";

type Props = {
  ns: MessageFeature;
  /** Message key for the title inside the namespace. */
  titleKey?: string;
  backHref?: string;
  children?: ReactNode;
};

// Placeholder screen frame until each screen is built from its design file.
// TODO(design): replace with the layout from the matching docs/design/*.dc.html.
export async function Screen({ ns, titleKey = "title", backHref, children }: Props) {
  const t = await getTranslations(ns);
  const common = await getTranslations("common");
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 pb-10 pt-20 md:max-w-[720px] md:px-6">
      {backHref ? (
        <Link href={backHref} className="text-muted underline">
          {common("back")}
        </Link>
      ) : null}
      <h1 className="text-3xl">{t(titleKey)}</h1>
      {children}
    </main>
  );
}

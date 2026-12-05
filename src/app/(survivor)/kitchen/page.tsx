import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Screen } from "@/components/Screen";
import { KITCHEN_DESTINATIONS } from "./destinations";

// Safe space home. TODO(design): build the tiles from Home.dc.html; the "More" list
// below is the temporary nav from CLAUDE.md §6 and should take the Home tile style.
export default async function KitchenHome() {
  const common = await getTranslations("common");
  const items = await Promise.all(
    KITCHEN_DESTINATIONS.map(async ({ href, ns, titleKey = "title" }) => {
      const t = await getTranslations(ns);
      return { href, label: t(titleKey) };
    }),
  );

  return (
    <Screen ns="home">
      <section aria-labelledby="more-title" className="flex flex-col gap-3">
        <h2 id="more-title" className="text-xl">
          {common("more")}
        </h2>
        <ul className="grid grid-cols-2 gap-3">
          {items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="flex min-h-16 items-center rounded-xl border border-border bg-surface p-4"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </Screen>
  );
}

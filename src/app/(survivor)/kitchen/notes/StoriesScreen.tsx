"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { BackLink, Card, Eyebrow, ScreenColumn, ScreenFooter } from "@/components/ui";
import { listStories } from "@/lib/stories/client";
import { MyStories } from "./MyStories";
import { useLocaleSafe } from "./useLocaleSafe";

const GLOWS = ["accent", "purple"] as const;

/**
 * Anonymous stories (Stories.dc.html).
 * NOTE(design-conflict): the design's meta line shows a city ("Anonymous · Adama · 4 min").
 * No place is stored with a story at all, so the line shows "Anonymous · 4 min" (safety rule 6).
 */
export function StoriesScreen() {
  const t = useTranslations("notes");
  const common = useTranslations("common");
  const locale = useLocaleSafe();
  const query = useQuery({
    queryKey: ["stories", locale],
    queryFn: ({ signal }) => listStories(locale, signal),
    gcTime: 0,
    retry: false,
  });
  const stories = query.data ?? [];

  return (
    <ScreenColumn className="lg:max-w-[1040px]">
      <Card tone="hero" className="pb-8">
        <BackLink href="/kitchen" label={common("back")} />
        <Eyebrow className="mt-8">{t("eyebrow")}</Eyebrow>
        <h1 className="mt-1.5 font-serif text-[36px] leading-none text-fg">{t("heading")}</h1>
      </Card>

      {query.isPending ? (
        <p role="status" className="px-2 text-[15px] text-muted">
          {t("loading")}
        </p>
      ) : query.isError ? (
        <p role="status" className="px-2 text-[15px] text-muted">
          {t("offline")}
        </p>
      ) : stories.length === 0 ? (
        <p className="px-2 text-[15px] text-muted">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-3.5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4">
          {stories.map((s, i) => {
            const glow = GLOWS[i % GLOWS.length];
            return (
              <li key={s.id}>
                <Link href={`/kitchen/notes/${s.id}`} className="block rounded-card">
                  <Card as="div" glow={glow}>
                    <Eyebrow tone={glow}>{t("storyEyebrow")}</Eyebrow>
                    <h2 className="mt-1 font-serif text-2xl leading-snug text-fg">{s.title}</h2>
                    {s.excerpt ? <p className="mt-1.5 text-base leading-snug text-muted">&quot;{s.excerpt}&quot;</p> : null}
                    <p className="mt-1.5 text-[15px] text-muted">
                      {t("anonymous")} · {t("minutes", { n: s.readMinutes })}
                    </p>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {stories.some((s) => s.sample) ? <p className="px-2 text-[15px] text-muted">{t("footnote")}</p> : null}

      <MyStories />

      <ScreenFooter>
        <Link
          href="/kitchen/notes/new"
          className="flex min-h-[52px] w-full items-center justify-center rounded-full bg-surface px-6 text-base font-semibold text-accent-ink lg:w-auto lg:min-w-80"
        >
          {t("shareCta")}
        </Link>
      </ScreenFooter>
    </ScreenColumn>
  );
}

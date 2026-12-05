"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Card } from "@/components/ui";
import { deleteStory, ownStories } from "@/lib/stories/client";
import { useStoryTokens } from "@/lib/stories/tokens";

/**
 * Her own stories, known only from the delete tokens on her phone.
 * TODO(design): no frame for this list; built from Card + the Row hairline style.
 */
export function MyStories() {
  const t = useTranslations("notes.mine");
  const common = useTranslations("common");
  const { tokens, ready, forget } = useStoryTokens();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const entries = Object.entries(tokens);

  const query = useQuery({
    queryKey: ["own-stories", entries.map(([id]) => id).join(",")],
    queryFn: () => ownStories(entries.map(([storyId, deleteToken]) => ({ storyId, deleteToken }))),
    enabled: ready && entries.length > 0,
    gcTime: 0,
    retry: false,
  });
  const mine = (query.data?.stories ?? []).filter((s) => s.status !== "gone");
  if (!ready || mine.length === 0) return null;

  async function remove(storyId: string) {
    const token = tokens[storyId];
    if (!token) return;
    if (!(await deleteStory(storyId, token))) return setFailed(true);
    setFailed(false);
    setConfirming(null);
    await forget(storyId);
    await queryClient.invalidateQueries({ queryKey: ["stories"] });
  }

  return (
    <section aria-labelledby="my-stories" className="mt-2 flex flex-col gap-3">
      <div className="px-1">
        <h2 id="my-stories" className="font-serif text-2xl text-fg">
          {t("title")}
        </h2>
        <p className="mt-1 text-[15px] text-muted">{t("note")}</p>
      </div>
      <Card className="py-1">
        <ul>
          {mine.map((s) => (
            <li key={s.storyId} className="border-b border-line py-3 last:border-b-0">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  {s.status === "published" ? (
                    <Link href={`/kitchen/notes/${s.storyId}`} className="block truncate text-base font-semibold text-fg">
                      {s.title}
                    </Link>
                  ) : (
                    <p className="truncate text-base font-semibold text-fg">{s.title}</p>
                  )}
                  <p className={s.status === "published" ? "text-[15px] text-green" : "text-[15px] text-muted"}>{t(s.status)}</p>
                </div>
                {confirming !== s.storyId ? (
                  <button
                    type="button"
                    onClick={() => setConfirming(s.storyId)}
                    className="min-h-11 shrink-0 rounded-full bg-sunken px-4 text-[15px] text-fg"
                  >
                    {t("delete")}
                  </button>
                ) : null}
              </div>
              {confirming === s.storyId ? (
                <div role="alertdialog" aria-label={t("delete")} className="mt-2">
                  <p className="text-[15px] text-fg">{t("confirm")}</p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => void remove(s.storyId)}
                      className="min-h-11 flex-1 rounded-full border-2 border-accent-ink px-4 text-base font-semibold text-accent-ink"
                    >
                      {t("yes")}
                    </button>
                    <button type="button" onClick={() => setConfirming(null)} className="min-h-11 flex-1 rounded-full bg-sunken px-4 text-base text-fg">
                      {common("cancel")}
                    </button>
                  </div>
                  {failed ? (
                    <p role="alert" className="mt-2 text-[15px] text-accent-ink">
                      {t("failed")}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

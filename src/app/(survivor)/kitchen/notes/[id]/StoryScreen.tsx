"use client";

import { OfflineNotice } from "@/components/safety";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { BackLink, Eyebrow, ScreenColumn, ScreenFooter } from "@/components/ui";
import type { Comment, StoryDetail } from "@/lib/contracts";
import { getStory, postComment } from "@/lib/stories/client";
import { cn } from "@/lib/utils";
import { useLocaleSafe } from "../useLocaleSafe";

/**
 * Story + moderated comments (Story.dc.html).
 * NOTE(design-conflict): the design shows a community commenter as "her-51bd". Community
 * comments carry no identity at all, so they show "Anonymous" (safety rule 6).
 */
export function StoryScreen({ id }: { id: string }) {
  const t = useTranslations("notes");
  const common = useTranslations("common");
  const locale = useLocaleSafe();
  const query = useQuery({
    queryKey: ["story", id, locale],
    queryFn: ({ signal }) => getStory(id, locale, signal),
    gcTime: 0,
    retry: false,
  });

  // No hero card: line the Exit pill up with the back button, as on the chat screen.
  useEffect(() => {
    document.documentElement.style.setProperty("--exit-top", "22px");
    return () => {
      document.documentElement.style.removeProperty("--exit-top");
    };
  }, []);

  const story = query.data;
  return (
    <ScreenColumn>
      <BackLink href="/kitchen/notes" label={common("back")} />
      <OfflineNotice />
      {query.isPending ? (
        <p role="status" className="mt-6 text-base text-muted">
          {t("story.loading")}
        </p>
      ) : query.isError ? (
        <p role="status" className="mt-6 text-base text-muted">
          {t("offline")}
        </p>
      ) : !story ? (
        <p className="mt-6 text-base text-fg">{t("story.notFound")}</p>
      ) : (
        <StoryBody story={story} />
      )}
    </ScreenColumn>
  );
}

function StoryBody({ story }: { story: StoryDetail }) {
  const t = useTranslations("notes");
  return (
    <>
      <div className="mt-2 flex flex-col gap-1 px-1.5">
        <Eyebrow>{story.sample ? `${t("storyEyebrow")} · ${t("sample")}` : t("storyEyebrow")}</Eyebrow>
        <h1 className="font-serif text-[34px] leading-[0.98] text-fg">{story.title}</h1>
      </div>
      <p className="px-1.5 text-[15px] text-muted">
        {t("anonymous")} · {t("minutesRead", { n: story.readMinutes })}
      </p>
      <p className="whitespace-pre-line px-1.5 font-serif text-xl leading-[1.45] text-fg">{story.body}</p>
      <p className="mx-1.5 flex w-fit items-center gap-2 rounded-full bg-purple-soft px-3 py-1 text-[15px] text-purple">
        <LockIcon />
        {t("story.removedByAi")}
      </p>
      <Comments story={story} />
    </>
  );
}

function LockIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function Comments({ story }: { story: StoryDetail }) {
  const t = useTranslations("notes.story");
  const locale = useLocaleSafe();
  const queryClient = useQueryClient();
  const [added, setAdded] = useState<Comment[]>([]);
  const [draft, setDraft] = useState("");
  const [state, setState] = useState<"idle" | "posting">("idle");
  const [notice, setNotice] = useState<string | null>(null);
  const comments = [...story.comments, ...added.filter((a) => !story.comments.some((c) => c.id === a.id))];

  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || state === "posting") return;
    setState("posting");
    setNotice(null);
    const res = await postComment(story.id, body, locale);
    setState("idle");
    if (!res) return setNotice(t("failed"));
    if (res.result === "blocked" || !res.comment) {
      return setNotice(res.reason ? `${t("blocked")} ${res.reason}` : t("blockedFallback"));
    }
    setDraft("");
    setAdded((current) => [...current, res.comment as Comment]);
    void queryClient.invalidateQueries({ queryKey: ["stories"] });
  }

  return (
    <>
      <section aria-labelledby="comments-title" className="rounded-card bg-surface px-5 py-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="comments-title" className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
            {t("comments", { n: comments.length })}
          </h2>
          <p className="text-[15px] text-muted">{t("reviewed")}</p>
        </div>
        {comments.length ? (
          <ul className="mt-2">
            {comments.map((c) => (
              <li key={c.id} className="flex gap-3 border-b border-line py-3 last:border-b-0">
                <span
                  aria-hidden
                  className={cn("mt-0.5 size-8 shrink-0 rounded-full", c.authorRole === "counselor" ? "bg-green" : "bg-border-soft")}
                />
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-base font-semibold text-fg">
                    {c.authorRole === "counselor" ? (
                      <>
                        {c.counselorInitial ? t("counselor", { initial: c.counselorInitial }) : t("counselorBadge")}
                        <span className="rounded-full bg-green-soft px-2.5 py-0.5 text-xs font-semibold uppercase tracking-[0.14em] text-green">
                          {t("counselorBadge")}
                        </span>
                      </>
                    ) : (
                      // NOTE(design-conflict): never a handle; community comments are anonymous.
                      <AnonymousName />
                    )}
                  </p>
                  <p className="mt-1 text-base leading-snug text-fg">{c.body}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <ScreenFooter>
        {/* Sample stories live in content, not the database: the composer shows, disabled. */}
        <div className="flex w-full flex-col gap-2">
            {story.sample ? <p className="px-2 text-[15px] text-muted">{t("sampleClosed")}</p> : null}
            {notice ? (
              <p role="alert" className="px-2 text-[15px] text-accent-ink">
                {notice}
              </p>
            ) : null}
            <form onSubmit={submit} className="flex w-full items-center gap-2 rounded-full bg-surface p-1.5 pl-5">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={t("write")}
                aria-label={t("write")}
                maxLength={1000}
                disabled={story.sample}
                autoComplete="off"
                className="min-w-0 flex-1 bg-transparent text-base text-fg placeholder:text-muted focus:outline-none"
              />
              <button
                type="submit"
                disabled={story.sample || state === "posting" || !draft.trim()}
                className="h-11 shrink-0 rounded-full bg-accent-gradient px-5 text-base font-semibold text-on-accent disabled:opacity-60"
              >
                {state === "posting" ? t("posting") : t("post")}
              </button>
            </form>
          </div>
      </ScreenFooter>
    </>
  );
}

function AnonymousName() {
  const t = useTranslations("notes");
  return <>{t("anonymous")}</>;
}

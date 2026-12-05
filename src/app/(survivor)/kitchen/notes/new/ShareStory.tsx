"use client";

import { OfflineNotice } from "@/components/safety";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BackLink, Button, Card, Eyebrow, ScreenColumn, ScreenFooter, Switch } from "@/components/ui";
import type { CleanStory } from "@/lib/ai/schemas";
import { cleanStory, createStory } from "@/lib/stories/client";
import { useStoryTokens } from "@/lib/stories/tokens";
import { useLocaleSafe } from "../useLocaleSafe";

type Stage = "write" | "checking" | "review" | "sending" | "sent";
const MIN_LENGTH = 20;

/**
 * Share a story (ShareStory.dc.html). Echo removes names and places; she reads what was
 * removed, decides on counselor replies, and sends. Nothing is stored about who she is.
 * TODO(design): the writing step and the "sent" step have no frame; built from the same card.
 */
export function ShareStory() {
  const t = useTranslations("notes.new");
  const common = useTranslations("common");
  const locale = useLocaleSafe();
  const { remember } = useStoryTokens();
  const [stage, setStage] = useState<Stage>("write");
  const [draft, setDraft] = useState("");
  const [cleaned, setCleaned] = useState<CleanStory | null>(null);
  const [replies, setReplies] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.style.setProperty("--exit-top", "22px");
    return () => {
      document.documentElement.style.removeProperty("--exit-top");
    };
  }, []);

  async function check() {
    if (draft.trim().length < MIN_LENGTH) return setNotice(t("tooShort"));
    setNotice(null);
    setStage("checking");
    const result = await cleanStory(draft.trim(), locale);
    if (!result) {
      setStage("write");
      return setNotice(t("cleanFailed"));
    }
    setCleaned(result);
    setStage("review");
  }

  async function send() {
    if (!cleaned) return;
    setNotice(null);
    setStage("sending");
    const res = await createStory({ body: cleaned.cleanText, locale, counselorReplies: replies });
    if (!res) {
      setStage("review");
      return setNotice(t("sendFailed"));
    }
    // The one-time delete token stays on her phone only, encrypted.
    await remember(res.storyId, res.deleteToken).catch(() => {});
    setStage("sent");
  }

  // Phones, emails and kebele numbers are taken out before Echo sees the text, so Echo only
  // knows them as markers like [place]; name the kind instead of showing the marker.
  const originalLabel = (text: string) => {
    const marker = /^\[(place|phone|email|link|name)\]$/.exec(text.trim());
    return marker ? t(`markers.${marker[1]}`) : text;
  };

  if (stage === "sent") return <Sent />;

  const reviewing = (stage === "review" || stage === "sending") && cleaned;
  return (
    <ScreenColumn>
      <BackLink href="/kitchen/notes" label={common("back")} />
      <div className="mt-2 flex flex-col gap-1 px-1.5">
        <Eyebrow>{t("eyebrow")}</Eyebrow>
        <h1 className="font-serif text-[36px] leading-[1.1] text-fg">{t("heading")}</h1>
      </div>
      <OfflineNotice />

      {reviewing ? (
        <>
          <Card>
            <p className="font-serif text-xl leading-[1.55] text-fg">
              <Highlighted text={cleaned.cleanText} phrases={cleaned.removed.map((r) => r.replacement)} />
            </p>
            <button type="button" onClick={() => setStage("write")} className="mt-2 min-h-11 text-[15px] font-semibold text-accent-ink">
              {t("edit")}
            </button>
          </Card>
          <Card glow="purple">
            <Eyebrow tone="purple">{t("removed", { n: cleaned.removed.length })}</Eyebrow>
            {cleaned.removed.length ? (
              <ul className="mt-1">
                {cleaned.removed.map((r, i) => (
                  <li key={`${r.text}-${i}`} className="flex items-center justify-between gap-4 border-b border-line py-2 last:border-b-0">
                    <s className="min-w-0 truncate text-base text-muted">{originalLabel(r.text)}</s>
                    <span className="shrink-0 text-base font-semibold text-purple">→ {r.replacement}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[15px] text-muted">{t("nothingRemoved")}</p>
            )}
          </Card>
          <div className="flex items-center justify-between gap-4 px-2">
            <span className="text-base text-fg">{t("replies")}</span>
            <Switch checked={replies} onChange={setReplies} label={t("replies")} />
          </div>
        </>
      ) : (
        <Card>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t("placeholder")}
            aria-label={t("heading")}
            maxLength={5000}
            rows={8}
            readOnly={stage === "checking"}
            className="w-full resize-none bg-transparent font-serif text-xl leading-[1.6] text-fg placeholder:text-muted focus:outline-none"
          />
        </Card>
      )}

      {notice ? (
        <p role="alert" className="px-2 text-[15px] text-accent-ink">
          {notice}
        </p>
      ) : null}

      <ScreenFooter>
        {reviewing ? (
          <Button onClick={send} disabled={stage === "sending"}>
            {stage === "sending" ? t("sending") : t("send")}
          </Button>
        ) : (
          <Button onClick={check} disabled={stage === "checking"}>
            {stage === "checking" ? t("checking") : t("check")}
          </Button>
        )}
      </ScreenFooter>
    </ScreenColumn>
  );
}

/** The cleaned text with each replacement phrase shown as a purple chip, as in the design. */
function Highlighted({ text, phrases }: { text: string; phrases: string[] }) {
  const unique = [...new Set(phrases.map((p) => p.trim()).filter(Boolean))].sort((a, b) => b.length - a.length);
  if (!unique.length) return <>{text}</>;
  const pattern = new RegExp(`(${unique.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gu");
  const parts: ReactNode[] = text.split(pattern).map((part, i) =>
    unique.includes(part) ? (
      <span key={i} className="mx-0.5 rounded-full bg-purple-soft px-2.5 py-0.5 font-sans text-[15px] font-semibold text-purple">
        {part}
      </span>
    ) : (
      part
    ),
  );
  return <>{parts}</>;
}

function Sent() {
  const t = useTranslations("notes.new.sent");
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => titleRef.current?.focus(), []);
  return (
    <ScreenColumn>
      <Card tone="hero" className="mt-14 pb-8">
        <Eyebrow tone="green">{t("eyebrow")}</Eyebrow>
        <h1 ref={titleRef} tabIndex={-1} className="mt-3 font-serif text-[34px] leading-[1.15] text-fg focus:outline-none">
          {t("title")}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted">{t("body")}</p>
      </Card>
      <ScreenFooter>
        <Link
          href="/kitchen/notes"
          className="flex min-h-[52px] w-full items-center justify-center rounded-full bg-accent-gradient px-6 text-base font-semibold text-on-accent"
        >
          {t("done")}
        </Link>
      </ScreenFooter>
    </ScreenColumn>
  );
}

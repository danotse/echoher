"use client";

import { OfflineNotice } from "@/components/safety";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { BackLink, Button, Card, CheckCircle, Eyebrow, Rings, Row, ScreenColumn, ScreenFooter } from "@/components/ui";
import type { Locale } from "@/i18n/config";
import { generatePhrase } from "@/lib/auth-phrase";
import { keepSpace } from "@/lib/auth-space";
import { useSpace } from "@/lib/crypto";
import { ethiopianDayOf } from "@/lib/ethiopian-date";
import { ReturnForm } from "./ReturnForm";

// "Keep my space" (CLAUDE.md §7). TODO(design): no frame; built in the Setup.dc.html style.
type View = "intro" | "phrase" | "kept" | "return";

export function KeepSpace() {
  const { settings, updateSettings } = useSpace();
  const [view, setView] = useState<View>(() => (settings?.kept ? "kept" : "intro"));
  // Shown once: lives only in this component's memory, never stored or sent anywhere but sign-up.
  const [phrase, setPhrase] = useState<string[] | null>(null);
  const [welcomeBack, setWelcomeBack] = useState(false);

  if (!settings) return null;

  if (view === "return") {
    return (
      <ReturnForm
        onBack={() => setView(settings.kept ? "kept" : "intro")}
        onReturned={async (handle) => {
          await updateSettings({ handle, kept: true });
          setWelcomeBack(true);
          setView("kept");
        }}
      />
    );
  }

  if (view === "phrase" && phrase) {
    return (
      <PhraseView
        words={phrase}
        handle={settings.handle}
        onDone={() => {
          setPhrase(null);
          setView("kept");
        }}
      />
    );
  }

  if (view === "kept") return <KeptView handle={settings.handle} welcomeBack={welcomeBack} onReturn={() => setView("return")} />;

  return (
    <IntroView
      handle={settings.handle}
      onKept={async (handle, words) => {
        await updateSettings({ handle, kept: true });
        setPhrase(words);
        setView("phrase");
      }}
      onReturn={() => setView("return")}
    />
  );
}

function StatusLine() {
  const t = useTranslations("key");
  return (
    <p className="flex items-center gap-2.5 text-[15px] text-muted">
      <span aria-hidden className="size-2 rounded-full bg-green-dot" />
      {t("status")}
    </p>
  );
}

function NameCard({ handle }: { handle: string }) {
  const t = useTranslations("key");
  return (
    <Card glow="green">
      <Eyebrow tone="green">{t("nameLabel")}</Eyebrow>
      <p className="mt-3 font-serif text-[30px] leading-none text-fg">{handle}</p>
    </Card>
  );
}

function IntroView({
  handle,
  onKept,
  onReturn,
}: {
  handle: string;
  onKept: (handle: string, words: string[]) => Promise<void>;
  onReturn: () => void;
}) {
  const t = useTranslations("key");
  const common = useTranslations("common");
  const locale = useLocale() as Locale;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function keep() {
    setBusy(true);
    setError(null);
    const words = generatePhrase(locale);
    const result = await keepSpace(handle, words.join(" "));
    setBusy(false);
    if (result.ok) await onKept(result.data.handle, words);
    else setError(t(`errors.${result.error}`));
  }

  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-8">
        <div className="flex items-center gap-4">
          <BackLink href="/kitchen" label={common("back")} />
          <StatusLine />
        </div>
        <Rings className="mt-7" />
        <h1 className="mt-5 font-serif text-[32px] leading-[1.1] text-fg">{t("intro.heading")}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted">{t("intro.body")}</p>
      </Card>
      <OfflineNotice />

      <NameCard handle={handle} />

      <Card glow="purple" className="pb-2">
        <Eyebrow tone="purple">{t("whatComesBack")}</Eyebrow>
        <div className="mt-1">
          <Row muted label={t("chats")} value={<span className="text-green">{t("comesBack")}</span>} />
          <Row muted label={t("referrals")} value={<span className="text-green">{t("comesBack")}</span>} />
          <Row muted label={t("onPhone")} value={t("staysHere")} />
        </div>
      </Card>

      <ScreenFooter>
        <p role="alert" className="min-h-6 text-center text-[15px] text-accent-ink">
          {error}
        </p>
        <Button onClick={keep} disabled={busy}>
          {busy ? t("keeping") : t("keep")}
        </Button>
        <button type="button" onClick={onReturn} className="min-h-11 text-base text-muted">
          {t("haveWords")}
        </button>
      </ScreenFooter>
    </ScreenColumn>
  );
}

const HIDE_DAYS = [3, 9, 14, 22];

function PhraseView({ words, handle, onDone }: { words: string[]; handle: string; onDone: () => void }) {
  const t = useTranslations("key");
  const common = useTranslations("common");
  const [wrote, setWrote] = useState(false);
  const code = handle.replace(/^her-/, "");
  const month = (common.raw("calendar.months") as string[])[ethiopianDayOf(new Date()).month - 1];

  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-8">
        <StatusLine />
        <Eyebrow className="mt-8">{t("phrase.eyebrow")}</Eyebrow>
        <h1 className="mt-3 font-serif text-[32px] leading-[1.1] text-fg">{t("phrase.heading")}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted">{t("phrase.body")}</p>
      </Card>

      <Card>
        <ol className="grid grid-cols-2 gap-2">
          {words.map((word, i) => (
            <li key={i} className="flex h-[72px] items-center gap-3 rounded-tile bg-sunken px-4">
              <span className="text-[13px] text-muted">{i + 1}</span>
              <span className="font-serif text-[26px] leading-none text-fg">{word}</span>
            </li>
          ))}
        </ol>
      </Card>

      <NameCard handle={handle} />

      <Card glow="green">
        <Eyebrow tone="green">{t("hide.eyebrow")}</Eyebrow>
        <p className="mt-3 text-base text-fg">{t("hide.list")}</p>
        <div className="mt-2 rounded-tile bg-sunken px-4 py-3 font-mono text-[15px] text-muted-strong">
          <p>{t("hide.listTitle")}:</p>
          {words.map((word, i) => (
            <p key={i}>– {word}</p>
          ))}
          <p>{code}</p>
        </div>
        <p className="mt-4 text-base text-fg">{t("hide.dates")}</p>
        <div className="mt-2 rounded-tile bg-sunken px-4 py-3 font-mono text-[15px] text-muted-strong">
          {words.map((word, i) => (
            <p key={i}>
              {month} {HIDE_DAYS[i]} · {word}
            </p>
          ))}
        </div>
        <p className="mt-4 text-[15px] text-muted">{t("hide.name", { code })}</p>
      </Card>

      <button
        type="button"
        role="checkbox"
        aria-checked={wrote}
        onClick={() => setWrote((v) => !v)}
        className="flex min-h-14 items-center gap-4 rounded-card bg-surface px-5 text-left text-base text-fg"
      >
        <CheckCircle checked={wrote} />
        {t("wroteDown", { code })}
      </button>

      <ScreenFooter>
        <Button onClick={onDone} disabled={!wrote}>
          {t("done")}
        </Button>
      </ScreenFooter>
    </ScreenColumn>
  );
}

function KeptView({ handle, welcomeBack, onReturn }: { handle: string; welcomeBack: boolean; onReturn: () => void }) {
  const t = useTranslations("key");
  const common = useTranslations("common");
  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-8">
        <BackLink href="/kitchen" label={common("back")} />
        <Eyebrow tone="green" className="mt-8">
          {t("kept.eyebrow")}
        </Eyebrow>
        <h1 className="mt-3 font-serif text-[32px] leading-[1.1] text-fg">{t("kept.heading")}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted">{t("kept.body")}</p>
      </Card>
      {welcomeBack ? (
        <p role="status" className="px-2 text-base text-green">
          {t("kept.welcomeBack")}
        </p>
      ) : null}
      <NameCard handle={handle} />
      <ScreenFooter>
        <button type="button" onClick={onReturn} className="min-h-11 text-base text-muted">
          {t("haveWords")}
        </button>
      </ScreenFooter>
    </ScreenColumn>
  );
}

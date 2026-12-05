"use client";

import { OfflineNotice } from "@/components/safety";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Button, Card, Eyebrow, ScreenColumn, ScreenFooter } from "@/components/ui";
import { normalizePhrase, PHRASE_WORDS } from "@/lib/auth-phrase";
import { returnToSpace } from "@/lib/auth-space";

const inputClass = "h-12 w-full rounded-tile bg-sunken px-4 text-base text-fg placeholder:text-muted";

/**
 * "Come back with my phrase" (used on /kitchen/key and in Setup).
 * TODO(design): no frame; built in the Setup.dc.html style.
 */
export function ReturnForm({ onBack, onReturned }: { onBack: () => void; onReturned: (handle: string) => void }) {
  const t = useTranslations("key");
  const common = useTranslations("common");
  const [code, setCode] = useState("");
  const [words, setWords] = useState<string[]>(() => Array.from({ length: PHRASE_WORDS }, () => ""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const handle = `her-${code.trim().toLowerCase()}`;
    const phrase = normalizePhrase(words.join(" "));
    if (!/^her-[0-9a-f]{4}$/.test(handle) || phrase.split(" ").length !== PHRASE_WORDS) {
      setError(t("errors.bad_request"));
      return;
    }
    setBusy(true);
    setError(null);
    const result = await returnToSpace(handle, phrase);
    setBusy(false);
    if (result.ok) onReturned(result.data.handle);
    else setError(t(`errors.${result.error}`));
  }

  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-8">
        <p className="flex items-center gap-2.5 text-[15px] text-muted">
          <span aria-hidden className="size-2 rounded-full bg-green-dot" />
          {t("status")}
        </p>
        <Eyebrow className="mt-8">{t("return.eyebrow")}</Eyebrow>
        <h1 className="mt-3 font-serif text-[32px] leading-[1.1] text-fg">{t("return.heading")}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted">{t("return.body")}</p>
      </Card>
      <OfflineNotice />

      <form id="return-form" onSubmit={submit} className="contents">
        <Card glow="green">
          <label htmlFor="return-code">
            <Eyebrow tone="green">{t("return.nameLabel")}</Eyebrow>
          </label>
          <div className="mt-3 flex items-center gap-1 font-serif text-[30px] leading-none text-fg">
            <span aria-hidden>her-</span>
            <input
              id="return-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^0-9a-fA-F]/g, "").slice(0, 4))}
              inputMode="text"
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              maxLength={4}
              placeholder="7c1a"
              aria-label={t("return.nameLabel")}
              className="h-12 w-32 rounded-tile bg-sunken px-3 font-serif text-[30px] text-fg placeholder:text-muted"
            />
          </div>
        </Card>

        <Card>
          <Eyebrow tone="slate">{t("return.wordsLabel")}</Eyebrow>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {words.map((word, i) => (
              <input
                key={i}
                value={word}
                onChange={(e) => setWords((w) => w.map((v, j) => (j === i ? e.target.value : v)))}
                placeholder={t("return.word", { n: i + 1 })}
                aria-label={t("return.word", { n: i + 1 })}
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                className={inputClass}
              />
            ))}
          </div>
        </Card>
      </form>

      <ScreenFooter>
        <p role="alert" className="min-h-6 text-center text-[15px] text-accent-ink">
          {error}
        </p>
        <Button type="submit" form="return-form" disabled={busy}>
          {busy ? t("return.checking") : t("return.submit")}
        </Button>
        <button type="button" onClick={onBack} className="min-h-11 text-base text-muted">
          {common("cancel")}
        </button>
      </ScreenFooter>
    </ScreenColumn>
  );
}

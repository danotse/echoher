"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState, type FormEvent } from "react";
import { SimulatedBadge } from "@/components/safety";
import { BackLink, Button, Eyebrow, ScreenColumn } from "@/components/ui";
import { listLessons, services } from "@/content";
import { isLocale } from "@/i18n/config";
import { USSD_CODE, USSD_LESSON_LIMIT, ussdAreas, ussdReply, ussdServices, type UssdState } from "@/lib/simulated/ussd";

// A USSD screen holds about 160 characters; longer text is cut, as an operator would.
const USSD_CHARS = 160;
const cut = (text: string) => (text.length > USSD_CHARS ? `${text.slice(0, USSD_CHARS - 1)}…` : text);

/**
 * USSD simulator (simulated, CLAUDE.md §4). A phone-shaped frame that walks the menu a basic
 * phone would get: learn, find help, call 7711. Nothing leaves the browser.
 * TODO(design): no frame for this screen; built from the tokens, Button and Eyebrow.
 */
export function UssdSimulator() {
  const t = useTranslations("demo.ussd");
  const places = useTranslations("places");
  const appLocale = useLocale();
  const locale = isLocale(appLocale) ? appLocale : "am";
  const lessons = listLessons(locale).slice(0, USSD_LESSON_LIMIT);
  const replyId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<UssdState | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [value, setValue] = useState("");

  function dial() {
    setState({ screen: "home" });
    setInvalid(false);
    setValue("");
    queueMicrotask(() => input.current?.focus());
  }

  function send(event: FormEvent) {
    event.preventDefault();
    if (!state) return;
    const step = ussdReply(state, value, lessons.length);
    setState(step.state);
    setInvalid(step.invalid);
    setValue("");
    input.current?.focus();
  }

  function screenText(current: UssdState): string {
    switch (current.screen) {
      case "home":
        return [t("home.title"), `1. ${t("home.learn")}`, `2. ${t("home.help")}`, `3. ${t("home.call")}`, `0. ${t("home.exit")}`].join("\n");
      case "lessons":
        return [t("lessons"), ...lessons.map((l, i) => `${i + 1}. ${l.title}`), `0. ${t("back")}`].join("\n");
      case "lesson": {
        const lesson = lessons[current.index];
        return [cut(`${lesson.title}: ${lesson.summary}`), `0. ${t("back")}`, `00. ${t("home0")}`].join("\n");
      }
      case "areas":
        return [t("areas"), ...ussdAreas.map((a, i) => `${i + 1}. ${places(`areas.${a}`)}`), `0. ${t("back")}`].join("\n");
      case "services":
        return [
          t("services", { area: places(`areas.${current.area}`) }),
          ...ussdServices(services, current.area).map((s) => `${s.name[locale]}${s.phone ? ` ${s.phone}` : ""}${s.isFree ? ` (${t("free")})` : ""}`),
          `0. ${t("back")}`,
          `00. ${t("home0")}`,
        ].join("\n");
      case "call":
        return [t("call.body"), `1. ${t("call.now")}`, `0. ${t("back")}`].join("\n");
      case "ended":
        return current.dial ? t("dialing") : t("ended");
    }
  }

  const ended = state?.screen === "ended";

  return (
    <ScreenColumn>
      <BackLink href="/demo/status" label={t("back")} />
      <div className="flex flex-col gap-1 px-1.5">
        <div className="flex items-center gap-2">
          <Eyebrow tone="purple">{USSD_CODE}</Eyebrow>
          <SimulatedBadge />
        </div>
        <h1 className="font-serif text-[34px] leading-[1.05] text-fg">{t("title")}</h1>
        <p className="mt-1 text-[15px] leading-relaxed text-muted">{t("intro")}</p>
      </div>

      <section aria-label={t("phone")} className="mx-auto mt-2 w-full max-w-[320px] rounded-[44px] bg-ink-card px-3 pb-10 pt-8">
        <div aria-hidden className="mx-auto mb-4 h-1.5 w-16 rounded-full bg-on-ink-muted/40" />
        <div className="flex min-h-[460px] flex-col justify-center rounded-[28px] bg-sunken p-4">
          {state === null ? (
            <div className="flex flex-col items-center gap-5 text-center">
              <p className="text-sm text-muted">{t("dialLabel")}</p>
              <p className="font-serif text-[40px] leading-none text-fg">{USSD_CODE}</p>
              <Button onClick={dial}>{t("dial")}</Button>
            </div>
          ) : (
            <div className="rounded-tile bg-surface p-4">
              <p aria-live="polite" className="whitespace-pre-line text-base leading-relaxed text-fg">{screenText(state)}</p>
              {invalid && <p role="alert" className="mt-2 text-sm text-accent-ink">{t("invalid")}</p>}
              {ended ? (
                <div className="mt-4 flex flex-col gap-2">
                  {state.dial && (
                    // A real call to the free helpline; the menu around it is the simulated part.
                    <a href="tel:7711" className="flex min-h-[52px] items-center justify-center rounded-full bg-accent-gradient px-6 text-base font-semibold text-on-accent">
                      {t("realCall")}
                    </a>
                  )}
                  <button type="button" onClick={() => setState(null)} className="min-h-11 text-base font-semibold text-accent-ink">
                    {t("again")}
                  </button>
                </div>
              ) : (
                <form onSubmit={send} className="mt-4">
                  <label htmlFor={replyId} className="sr-only">{t("reply")}</label>
                  <input
                    id={replyId}
                    ref={input}
                    value={value}
                    onChange={(event) => setValue(event.target.value.replace(/[^0-9*#]/g, "").slice(0, 3))}
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder={t("reply")}
                    className="h-12 w-full rounded-tile bg-sunken px-4 text-base text-fg placeholder:text-muted"
                  />
                  <div className="mt-3 flex justify-end gap-2">
                    <button type="button" onClick={() => setState(null)} className="min-h-11 px-3 text-base font-semibold text-muted">
                      {t("cancel")}
                    </button>
                    <button type="submit" disabled={!value} className="min-h-11 px-3 text-base font-semibold text-accent-ink disabled:opacity-50">
                      {t("send")}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </section>
    </ScreenColumn>
  );
}

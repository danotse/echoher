"use client";

import { OfflineNotice } from "@/components/safety";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { BackLink, Button, Card, Eyebrow, ScreenColumn, ScreenFooter } from "@/components/ui";
import { askForPersonOnOpen } from "@/lib/chat/client";
import { cn } from "@/lib/utils";
import { ConsentRings } from "./ConsentRings";
import { isLevel, LEVELS, serviceFor, type Level } from "./levels";
import { MyReferrals } from "./MyReferrals";
import { PoliceCheck } from "./PoliceCheck";

/**
 * Consent dial (Consent.dc.html): who can see what she shared. Nothing is sent from this
 * screen; every level beyond "Only me" leads to a step where she approves exactly what goes.
 */
export function ConsentDial() {
  const t = useTranslations("share");
  const common = useTranslations("common");
  const router = useRouter();
  const params = useSearchParams();
  const initial = params.get("level");
  const [level, setLevel] = useState<Level>(isLevel(initial) ? initial : "counselor");
  const [policeCheck, setPoliceCheck] = useState(false);
  const [missing, setMissing] = useState(false);
  const reach = LEVELS.indexOf(level);

  function choose(next: Level) {
    setLevel(next);
    setPoliceCheck(false);
    setMissing(false);
    // Keep her choice in the URL so Back from the card returns to it. Nothing else is stored.
    router.replace(`/kitchen/share?level=${next}`, { scroll: false });
  }

  function openCard(target: "legal" | "police") {
    const serviceId = serviceFor(target);
    if (!serviceId) return setMissing(true);
    router.push(`/kitchen/share/card?service=${encodeURIComponent(serviceId)}`);
  }

  function next() {
    if (level === "me") return router.push("/kitchen");
    if (level === "counselor") {
      // Opens the chat on its consent step, where she picks what the counselor sees.
      askForPersonOnOpen();
      return router.push("/kitchen/ask");
    }
    if (level === "legal") return openCard("legal");
    setPoliceCheck(true);
  }

  return (
    <ScreenColumn>
      <Card tone="hero" className="pb-6">
        <BackLink href="/kitchen" label={common("back")} />
        <div className="mt-4">
          <ConsentRings level={level} />
        </div>
        <div className="mt-3.5 text-center" aria-live="polite">
          <Eyebrow tone="muted">{t("eyebrow")}</Eyebrow>
          <h1 className="mt-2 font-serif text-[40px] leading-[1.1] text-fg">{t(`levels.${level}.name`)}</h1>
          <p className="mx-auto mt-3 max-w-[290px] text-base leading-snug text-muted">{t(`levels.${level}.body`)}</p>
        </div>
      </Card>
      <OfflineNotice />

      <div role="group" aria-label={t("levelsLabel")} className="grid grid-cols-2 gap-2.5">
        {LEVELS.map((id, i) => {
          const selected = id === level;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              onClick={() => choose(id)}
              className={cn(
                "flex min-h-[50px] items-center gap-3 rounded-full px-5 text-left text-base",
                selected ? "border-2 border-accent bg-surface px-[19px] text-accent-ink" : "border border-border bg-hero text-fg",
              )}
            >
              <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", i <= reach ? "bg-accent" : "bg-border-soft")} />
              {t(`levels.${id}.name`)}
            </button>
          );
        })}
      </div>

      <p className="text-center text-[15px] text-muted">{t("neverShared")}</p>
      {missing ? (
        <p role="status" className="text-center text-[15px] text-fg">
          {t("noService")}
        </p>
      ) : null}

      <ScreenFooter>
        {policeCheck ? (
          <PoliceCheck onYes={() => openCard("police")} onNo={() => choose("legal")} />
        ) : (
          <Button onClick={next}>{t("continue")}</Button>
        )}
      </ScreenFooter>

      <MyReferrals />
    </ScreenColumn>
  );
}

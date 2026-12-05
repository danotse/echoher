"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { registerSensitiveState } from "@/components/safety/quick-exit";
import { RoundButton } from "@/components/ui";
import type { Locale } from "@/i18n/config";
import { languageNames } from "./controls";

const bars = [10, 18, 26, 14, 32, 22, 38, 16, 28, 40, 20, 30, 12, 24, 36, 18, 30, 42, 22, 14, 28, 34, 18, 26, 38, 20, 12, 30, 22, 16, 34, 22, 14, 10];
const rates = [1, 1.25, 1.5, 0.75];

function formatTime(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function Recording({ src, locale, compact = false, row }: {
  src: string | null;
  locale: Locale;
  compact?: boolean;
  /** Big play disc beside the waveform (HelperSession design), with its own labels. */
  row?: { play: string; pause: string };
}) {
  const t = useTranslations("basics");
  const taste = useTranslations("taste");
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(0);
  const [failed, setFailed] = useState(false);
  const unavailable = failed || !src;

  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    const stop = () => element.pause();
    const unregister = registerSensitiveState(stop);
    return () => { stop(); unregister(); };
  }, []);

  function toggle() {
    const element = audio.current;
    if (!element) return;
    if (element.paused) void element.play().catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === "AbortError")) setFailed(true);
    });
    else element.pause();
  }

  return (
    <div>
      {src && <audio
        ref={audio} src={src} preload={compact ? "none" : "metadata"}
        onDurationChange={(event) => {
          const seconds = event.currentTarget.duration;
          setDuration(Number.isFinite(seconds) ? seconds : 0);
        }}
        onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)} onError={() => { setFailed(true); setPlaying(false); }}
      />}
      {row ? (
        <div className="flex items-center gap-3.5">
          <RoundButton className="size-16 shrink-0 text-[28px] text-accent-ink disabled:opacity-50"
            aria-label={playing ? row.pause : row.play} onClick={toggle} disabled={unavailable}>
            <span aria-hidden>{playing ? "Ⅱ" : "▸"}</span>
          </RoundButton>
          <div aria-hidden className="flex h-11 flex-1 items-center gap-0.5 sm:gap-1">
            {bars.slice(0, 26).map((height, index) => (
              <span key={index} style={{ height }}
                className={`flex-1 rounded-xs ${duration && index / 26 < position / duration ? "bg-surface" : "bg-surface/45"}`} />
            ))}
          </div>
        </div>
      ) : compact ? (
        <button type="button" disabled={unavailable} onClick={toggle}
          className="flex min-h-11 items-center gap-2 rounded-full bg-surface/25 px-4 text-sm text-inherit disabled:opacity-50">
          <span aria-hidden>{playing ? "Ⅱ" : "▸"}</span>
          {playing ? t("pause") : taste("listen", { language: languageNames[locale] })}
        </button>
      ) : (
        <>
          <div className="relative mt-4">
            <div aria-hidden className="flex h-12 items-center gap-0.5 sm:gap-1">
              {bars.map((height, index) => (
                <span key={index} style={{ height }}
                  className={`flex-1 rounded-xs ${index / bars.length < position / duration ? "bg-surface" : "bg-surface/45"}`} />
              ))}
            </div>
            <input type="range" aria-label={t("seek")} aria-valuetext={formatTime(position)}
              min={0} max={duration || 1} step={0.1} value={Math.min(position, duration)}
              disabled={unavailable || !duration}
              onChange={(event) => { if (audio.current) audio.current.currentTime = event.currentTarget.valueAsNumber; }}
              className="absolute inset-0 h-12 w-full cursor-pointer opacity-0 focus-visible:opacity-100"
            />
          </div>
          <div aria-hidden className="mt-2 flex justify-between text-xs tabular-nums">
            <span>{formatTime(position)}</span><span>{duration ? formatTime(duration) : "—"}</span>
          </div>
          <div className="mt-2 flex items-center justify-center gap-[22px]">
            <RoundButton className="size-12 bg-surface/25 text-sm font-semibold text-on-accent disabled:opacity-50"
              aria-label={t("rewind")} disabled={unavailable || !duration}
              onClick={() => { if (audio.current) audio.current.currentTime = Math.max(0, audio.current.currentTime - 10); }}>−10</RoundButton>
            <RoundButton className="size-[72px] text-2xl font-bold text-accent-ink disabled:opacity-50"
              aria-label={playing ? t("pause") : t("play")} onClick={toggle} disabled={unavailable}>
              <span aria-hidden>{playing ? "Ⅱ" : "▸"}</span>
            </RoundButton>
            <RoundButton className="size-12 bg-surface/25 text-sm font-semibold text-on-accent disabled:opacity-50"
              disabled={unavailable} aria-label={t("speed", { rate: rates[rate] })}
              onClick={() => {
                const next = (rate + 1) % rates.length;
                if (audio.current) audio.current.playbackRate = rates[next];
                setRate(next);
              }}>{rates[rate]}×</RoundButton>
          </div>
        </>
      )}
      {unavailable && <p role="status" className="mt-2 text-sm">{compact || row ? taste("noAudio") : t("noAudio")}</p>}
    </div>
  );
}

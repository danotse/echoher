"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import events from "@/content/calendar-events.json";
import { RoundButton } from "@/components/ui";
import { daysInEthiopianMonth, toGregorian, type EthiopianDate } from "@/lib/ethiopian-date";
import { cn } from "@/lib/utils";

type Props = {
  today: EthiopianDate;
  /** Empty calendar for the duress PIN: no events, no secret entry. */
  empty?: boolean;
  onToday?: () => void;
};

function utcDate(e: EthiopianDate): Date {
  const g = toGregorian(e);
  return new Date(Date.UTC(g.year, g.month - 1, g.day));
}

function addDays(e: EthiopianDate, days: number): EthiopianDate {
  let { year, month, day } = e;
  day += days;
  while (day > daysInEthiopianMonth(year, month)) {
    day -= daysInEthiopianMonth(year, month);
    month += 1;
    if (month > 13) {
      month = 1;
      year += 1;
    }
  }
  return { year, month, day };
}

function eventOn(month: number, day: number) {
  return events.find((ev) => ev.month === month && ev.day === day);
}

function nextEvent(today: EthiopianDate) {
  for (let i = 1; i <= 60; i++) {
    const d = addDays(today, i);
    const ev = eventOn(d.month, d.day);
    if (ev) return { ev, date: d, inDays: i };
  }
  return null;
}

/** Ken calendar disguise (Main.dc.html). Tapping today's date is the secret entry. */
export function KenCalendar({ today, empty = false, onToday }: Props) {
  const t = useTranslations("disguise");
  const common = useTranslations("common");
  const locale = useLocale();
  const [view, setView] = useState({ year: today.year, month: today.month });

  const monthsGeez = t.raw("monthsGeez") as string[];
  const months = common.raw("calendar.months") as string[];
  const weekdays = t.raw("weekdays") as string[];

  const first = utcDate({ ...view, day: 1 });
  const leading = (first.getUTCDay() + 6) % 7; // Monday first
  const length = daysInEthiopianMonth(view.year, view.month);
  const gregMonth = new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(first);
  const isTodayMonth = view.year === today.year && view.month === today.month;

  const next = nextEvent(today);

  function step(delta: number) {
    setView(({ year, month }) => {
      const m = month + delta;
      if (m < 1) return { year: year - 1, month: 13 };
      if (m > 13) return { year: year + 1, month: 1 };
      return { year, month: m };
    });
  }

  const cells: Array<number | null> = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length }, (_, i) => i + 1),
  ];

  return (
    <main className="mx-auto flex w-full max-w-[430px] flex-1 flex-col px-4 pb-6 pt-[30px] md:max-w-[720px] md:px-6 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:content-start lg:gap-x-6">
      <header className="flex items-center justify-between px-2 lg:col-span-2">
        <p className="text-[15px] text-muted">{t("appLabel")}</p>
        <div className="flex gap-2">
          <RoundButton aria-label={t("prevMonth")} onClick={() => step(-1)}>
            ←
          </RoundButton>
          <RoundButton aria-label={t("nextMonth")} onClick={() => step(1)}>
            →
          </RoundButton>
        </div>
      </header>

      <h1 className="mt-6 px-2 font-serif text-5xl leading-none text-fg lg:col-start-1">
        {monthsGeez[view.month - 1]} {view.year}
      </h1>
      <p className="mt-3 px-2 text-[15px] text-muted lg:col-start-1">
        {t("subtitle", {
          ethMonth: months[view.month - 1],
          gregMonth,
          gregYear: first.getUTCFullYear(),
        })}
      </p>

      <section className="mt-6 rounded-card bg-surface px-2 pb-5 pt-6 md:px-5 lg:col-start-1">
        <div className="grid grid-cols-7 text-center text-[13px] text-muted">
          {weekdays.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-7 text-center">
          {cells.map((day, i) => {
            if (day === null) return <span key={`blank-${i}`} className="h-[52px] md:h-20" />;
            const isToday = isTodayMonth && day === today.day;
            const ev = empty ? undefined : eventOn(view.month, day);
            return (
              <button
                key={day}
                type="button"
                onClick={isToday && !empty ? onToday : undefined}
                aria-current={isToday ? "date" : undefined}
                className="flex h-[52px] flex-col items-center justify-center md:h-20"
              >
                <span
                  className={cn(
                    "flex size-[42px] items-center justify-center rounded-full text-[17px]",
                    isToday ? "bg-fg font-semibold text-surface" : "text-fg",
                    ev && !isToday && "font-semibold",
                  )}
                >
                  {day}
                </span>
                <span className={cn("-mt-1.5 size-1 rounded-full", ev && !isToday ? "bg-purple" : "bg-transparent")} />
              </button>
            );
          })}
        </div>
      </section>

      {!empty ? (
        <section className="mt-7 lg:col-start-2 lg:row-start-2 lg:row-span-3 lg:self-start">
          <p className="px-2 text-[13px] font-medium uppercase tracking-[0.14em] text-muted">{t("comingUp")}</p>
          <div className="mt-3 flex items-center justify-between rounded-card bg-surface px-5 py-4">
            {next ? (
              <>
                <div>
                  <p className="text-[17px] font-medium text-fg">{t(`events.${next.ev.id}`)}</p>
                  <p className="text-[15px] text-muted">
                    {t("eventWhen", {
                      when:
                        next.inDays === 1 ? t("tomorrow") : t("inDays", { count: next.inDays }),
                      month: months[next.date.month - 1],
                      day: next.date.day,
                    })}
                  </p>
                </div>
                <span aria-hidden className="size-2.5 rounded-full bg-purple" />
              </>
            ) : (
              <p className="text-[15px] text-muted">{t("nothingComingUp")}</p>
            )}
          </div>
        </section>
      ) : null}
    </main>
  );
}

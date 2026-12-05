"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { SimulatedBadge } from "@/components/safety";
import { Button, Card, Eyebrow, ScreenColumn } from "@/components/ui";
import { emptyFund, fundSchema, parseBirr } from "@/lib/local/private-tools";
import { usePrivateValue } from "@/lib/local/private-value";
import { equbExample } from "@/lib/simulated/equb";
import { LearningBack } from "../_learning/controls";
import { inputStyle, quietPill } from "../_private/ui";
import { OfflineBootstrap } from "../_support/ui";

const swatches = ["bg-accent", "bg-purple", "bg-green", "bg-slate", "bg-honey-ink", "bg-ring-3", "bg-purple-soft", "bg-green-soft"];

export function FundScreen() {
  const t = useTranslations("budget");
  const common = useTranslations("common");
  const formatter = useFormatter();
  const money = (amount: number) => formatter.number(amount / 100, { maximumFractionDigits: 2 });
  const fund = usePrivateValue("g", fundSchema);
  const { balance, goal } = fund.value ?? emptyFund;
  const [mode, setMode] = useState<"add" | "goal" | null>(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState<"invalid" | "saveError" | "saved" | null>(null);
  const [busy, setBusy] = useState(false);
  const [bank, setBank] = useState(false);
  const progress = goal ? Math.round(balance / goal * 100) : 0;
  const months = common.raw("calendar.months") as string[];

  function edit(next: "add" | "goal") {
    setMode(next);
    setAmount(next === "goal" && goal ? String(goal / 100) : "");
    setNote(null);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mode || !fund.ready || busy) return;
    const value = parseBirr(amount);
    if (value === null) {
      setNote("invalid");
      return;
    }
    setBusy(true);
    try {
      await fund.update((saved) => {
        const prior = saved ?? emptyFund;
        return mode === "goal" ? { ...prior, goal: value } : { ...prior, balance: prior.balance + value };
      });
      setMode(null);
      setAmount("");
      setNote("saved");
    } catch {
      setNote("saveError");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenColumn>
      <OfflineBootstrap />
      <section className="rounded-[32px] bg-danger-gradient p-[22px] text-on-accent">
        <LearningBack href="/kitchen" orange />
        <Eyebrow tone="on-accent" className="mt-5">{t("headline")}</Eyebrow>
        {fund.ready ? (
          <>
            <h1 className="mt-1 flex flex-wrap items-baseline gap-x-2 font-serif text-6xl leading-none">
              {money(balance)}<span className="font-sans text-lg">{t("birr")}</span>
            </h1>
            {goal && (
              <>
                <div role="progressbar" aria-label={t("goal")}
                  aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(progress, 100)}
                  className="mt-5 h-2.5 overflow-hidden rounded-full bg-surface/30">
                  <div className="h-full rounded-full bg-surface" style={{ width: `${Math.min(progress, 100)}%` }} />
                </div>
                <p className="mt-3 text-sm">{t("progress", { percent: formatter.number(progress), goal: money(goal) })}</p>
              </>
            )}
            <button type="button" onClick={() => edit("goal")} className="mt-2 min-h-11 rounded-full bg-surface px-4 text-sm font-semibold text-accent-ink">
              {t(goal ? "editGoal" : "setGoal")}
            </button>
          </>
        ) : (
          <h1 className="mt-3 text-base">{t(fund.failed ? "saveError" : "loading")}</h1>
        )}
      </section>

      {mode && <Card>
        <form onSubmit={save} className="grid gap-3">
          <label className="grid gap-2 text-sm font-medium">
            {t(mode === "goal" ? "goal" : "amount")}
            <input className={inputStyle} inputMode="decimal" autoComplete="off" value={amount} maxLength={14}
              onChange={(event) => setAmount(event.target.value)} />
          </label>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy || !amount.trim()}>{t("save")}</Button>
            <button type="button" disabled={busy} className={quietPill} onClick={() => { setMode(null); setAmount(""); }}>
              {common("cancel")}
            </button>
          </div>
        </form>
      </Card>}
      {note && <p role="status" className="px-2 text-sm text-muted">{t(note)}</p>}

      <Card glow="green">
        <div className="flex items-center justify-between gap-2">
          <Eyebrow tone="green">{t("equb")}</Eyebrow><SimulatedBadge />
        </div>
        <p className="mt-2 font-serif text-xl">{t("group", { count: equbExample.members, birr: equbExample.weeklyBirr })}</p>
        <div aria-hidden className="mt-3 flex flex-wrap gap-1.5">
          {swatches.map((color) => <span key={color} className={`size-8 rounded-full ${color}`} />)}
        </div>
        <p className="mt-2.5 text-sm text-muted">{t("payout", { month: months[equbExample.payout.month - 1], day: equbExample.payout.day })}</p>
      </Card>

      <Card glow="slate">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <Eyebrow tone="slate">{t("private")}</Eyebrow>
            <p className="mt-1 font-serif text-xl">{t("onPhone")}</p>
          </div>
          <button aria-expanded={bank} type="button" className={quietPill} onClick={() => setBank(!bank)}>
            {t("bank")} <span className="ms-2"><SimulatedBadge /></span>
          </button>
        </div>
        {bank && <p className="mt-2 text-sm text-muted">{t("bankDemo")}</p>}
      </Card>

      <div className="mt-auto pt-7">
        <Button type="button" disabled={!fund.ready || busy} onClick={() => edit("add")}>{t("add")}</Button>
      </div>
    </ScreenColumn>
  );
}

"use client";
import Link from "next/link";
import { useMemo } from "react";
import { useLedger } from "@/lib/ledger";
import { fmtDay, fmtMonth, money, signed, todayKey } from "@/lib/format";
import { depositFree, thisMonth, thisWeek } from "@/lib/stats";
import { Panel, cn, toneOf } from "./ui";

const link = "text-[13px] font-semibold text-brand hover:underline underline-offset-4";
const big = "amt whitespace-nowrap text-[22px] font-semibold tracking-[-0.01em] leading-tight";

function Meter({ value, max, label, over }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)} className="mt-4 h-2 bg-soft2 rounded-full overflow-hidden">
      <i className={cn("grow-x block h-full rounded-full", over ? "bg-down" : "bg-fill")} style={{ width: `${Math.min(100, (value / (max || 1)) * 100)}%` }} />
    </div>
  );
}
const Foot = ({ left, right }) => <div className="flex justify-between gap-3 text-[13px] text-mute mt-2"><span>{left}</span><span>{right}</span></div>;

export function WeekTracker() {
  const { tx, limit } = useLedger();
  const { days, total } = useMemo(() => thisWeek(tx), [tx]);
  const over = total > limit, today = todayKey();
  const top = Math.max(limit / 2, ...days.map((d) => d.dep), 1);
  return (
    <Panel title="This week">
      <div className={cn(big, over && "text-down")}>{over ? `${money(total - limit)} over` : `${money(limit - total)} left`}</div>
      <div className="grid grid-cols-7 gap-1.5 items-end h-28 mt-2">
        {days.map((d, i) => (
          <div key={d.k} className="flex flex-col items-center justify-end h-full gap-1">
            <span className="num text-[13px] text-mute">{d.dep ? Math.round(d.dep) : ""}</span>
            <span className={cn("w-full max-w-8 rounded-[6px]", d.dep ? "bg-bar" : "bg-soft2")} style={{ height: Math.max(3, Math.round((d.dep / top) * 56)) }} />
            <span className={cn("text-[13px]", d.k === today ? "text-ink font-semibold" : "text-mute")}>{"MTWTFSS"[i]}</span>
          </div>
        ))}
      </div>
      <Meter value={total} max={limit} over={over} label="Weekly deposits against your limit" />
      <Foot left={<>Deposited <span className="num">{money(total)}</span></>} right={<>Limit <span className="num">{money(limit, 0)}</span></>} />
    </Panel>
  );
}

export function MonthTracker() {
  const { tx, settings } = useLedger();
  const m = useMemo(() => thisMonth(tx), [tx]);
  const cap = settings.monthly_loss_cap, over = cap && m.loss > cap;
  return (
    <Panel title="This month">
      <div className={cn(big, toneOf(m.net))}>{signed(m.net)}</div>
      <dl className="mt-3 divide-y divide-line">
        {[["Deposited", money(m.dep)], ["Withdrawn", money(m.wd)], [`${fmtMonth(m.prevMonth).split(" ")[0]} by this day`, m.prevCount ? signed(m.prevNet) : "Nothing logged"]].map(([k, v]) => (
          <div key={k} className="flex justify-between py-2"><dt className="text-mute">{k}</dt><dd className={v.includes("$") ? "num" : "text-mute"}>{v}</dd></div>
        ))}
      </dl>
      {cap ? (
        <>
          <Meter value={m.loss} max={cap} over={over} label="Loss this month against your cap" />
          <Foot left={over ? <><span className="num">{money(m.loss - cap)}</span> past your cap</> : <><span className="num">{money(cap - m.loss)}</span> until your cap</>} right={<>Loss cap <span className="num">{money(cap, 0)}</span></>} />
        </>
      ) : <Link href="/settings#goals" className={cn(link, "inline-block mt-3")}>Set a monthly loss cap</Link>}
    </Panel>
  );
}

export function GoalsAndBreaks() {
  const { tx, settings, onBreak } = useLedger();
  const free = useMemo(() => depositFree(tx), [tx]);
  const goal = settings.streak_goal;
  if (!free && !onBreak) return null;
  return (
    <Panel title="Goals and breaks" right={<Link href="/settings#goals" className={link}>{goal || onBreak ? "Change" : "Set a goal"}</Link>} className="mt-10">
      {onBreak && <p className="rounded-[12px] bg-brandbg px-4 py-3 mb-4">You're on a break until <b>{fmtDay(settings.break_until, { weekday: "long", day: "numeric", month: "long" })}</b>.</p>}
      {free && (
        <>
          <div className="text-[22px] font-semibold tracking-[-0.01em] leading-tight">{free.current === 0 ? "Deposited today" : `${free.current} ${free.current === 1 ? "day" : "days"} without a deposit`}</div>
          {goal ? <Meter value={free.current} max={goal} label="Deposit-free days against your goal" /> : null}
          <Foot left={`Longest so far: ${free.best} ${free.best === 1 ? "day" : "days"}`} right={goal ? (free.current >= goal ? `Goal of ${goal} reached` : `Goal: ${goal} days`) : ""} />
        </>
      )}
    </Panel>
  );
}

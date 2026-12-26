"use client";
import { useMemo, useState } from "react";
import { X } from "@phosphor-icons/react";
import { useLedger } from "@/lib/ledger";
import { dayKey, fmtDay, fmtMonth, money, signed, weekKey } from "@/lib/format";
import { appLines, byApp, calendar, dated, depositPoints, heatmap, monthly, pace, patterns, sizes, splitAtCap, weekly, weeksOfHistory } from "@/lib/stats";
import Amount from "@/components/Amount";
import AppFilter from "@/components/AppFilter";
import { Bars, Heatmap, MonthBars, WeekBars } from "@/components/Charts";
import { AppLines, CalendarHeat, CapBars, DepositDots, PaceChart } from "@/components/InsightCharts";
import DataTable from "@/components/DataTable";
import TxTable from "@/components/TxTable";
import { Kpis, Panel, Segmented, Skeleton, cn, toneOf } from "@/components/ui";

const TABS = [["trends", "Trends"], ["habits", "Habits"], ["apps", "Apps"]];
const SPANS = [["8", "8 weeks"], ["12", "12"], ["26", "26"]];
const note = "text-[13px] text-mute";

const monthCols = [
  { id: "m", header: "Month", accessorKey: "k", cell: ({ getValue }) => fmtMonth(getValue()) },
  { id: "in", header: "Deposited", accessorKey: "dep", meta: { align: "right" }, cell: ({ getValue }) => <span className="num">{money(getValue())}</span> },
  { id: "out", header: "Withdrawn", accessorKey: "wd", meta: { align: "right" }, cell: ({ getValue }) => <span className="num">{money(getValue())}</span> },
  { id: "net", header: "Net", accessorKey: "net", meta: { align: "right" }, cell: ({ getValue }) => <span className={cn("num font-semibold", toneOf(getValue()))}>{signed(getValue())}</span> },
];

// The entries behind a tapped bar, square or dot.
function Picked({ title, rows, onClose }) {
  return (
    <div className="fade-in mt-4 -mx-5 px-5 md:mx-0 md:rounded-[12px] bg-soft pt-3 pb-1">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        <button aria-label="Close" onClick={onClose} className="h-9 w-9 -mr-2 grid place-items-center text-mute hover:text-ink"><X size={16} weight="bold" /></button>
      </div>
      {rows.length ? <TxTable rows={rows} /> : <p className="text-mute pb-3">Nothing logged.</p>}
    </div>
  );
}

function Trends({ tx, limit }) {
  const [span, setSpan] = useState("12");
  const [week, setWeek] = useState("");
  const p = useMemo(() => pace(tx), [tx]);
  const weeks = useMemo(() => weekly(tx, +span), [tx, span]);
  const months = useMemo(() => monthly(dated(tx)), [tx]);
  const over = limit === null ? 0 : weeks.filter((w) => w.dep > limit).length;
  const diff = p.soFar - p.prevSoFar;

  return (
    <div className="fade-in grid gap-10">
      <Panel title="This month's pace">
        <div className="text-[22px] font-semibold tracking-[-0.01em] leading-tight"><Amount value={p.soFar} /> deposited</div>
        <p className="text-mute mt-1 mb-4">{Math.abs(diff) < 0.005 ? `Level with ${fmtMonth(p.prev, true).split(" ")[0]} at this point.` : <><span className="num">{money(diff)}</span> {diff > 0 ? "more" : "less"} than {fmtMonth(p.prev, true).split(" ")[0]} at this point.</>} At this rate, <span className="num">{money(p.projected, 0)}</span> by month end.</p>
        <PaceChart data={p} />
      </Panel>

      <Panel title="Weekly deposits" right={<Segmented value={span} onChange={(v) => { setSpan(v); setWeek(""); }} options={SPANS} />}>
        <Kpis cols="md:grid-cols-3" className="mb-5" items={[
          { label: "Average week", value: money(weeks.reduce((s, w) => s + w.dep, 0) / weeks.length) },
          { label: "Biggest week", value: money(Math.max(...weeks.map((w) => w.dep))) },
          ...(limit === null ? [] : [{ label: "Weeks over limit", value: `${over} of ${weeks.length}`, tone: over ? "text-down" : "text-up" }]),
        ]} />
        <WeekBars data={weeks} limit={limit} selected={week} onSelect={(k) => setWeek(k === week ? "" : k)} />
        {week ? <Picked title={`Week of ${fmtDay(week, { day: "numeric", month: "long" })}`} rows={dated(tx).filter((t) => weekKey(t.occurred_at) === week)} onClose={() => setWeek("")} />
          : <p className={cn(note, "mt-3")}>Tap a week to see its entries.{limit !== null && ` Dashed line: your ${money(limit, 0)} limit.`}</p>}
      </Panel>

      <WhatIf tx={tx} start={limit ?? 40} />

      <Panel title="Month by month">
        <MonthBars data={months} />
        <DataTable columns={monthCols} data={[...months].reverse()} />
      </Panel>
    </div>
  );
}

function WhatIf({ tx, start }) {
  const weeks = useMemo(() => weekly(tx, weeksOfHistory(tx)), [tx]);
  const top = Math.max(50, Math.ceil(Math.max(0, ...weeks.map((w) => w.dep)) / 2 / 10) * 10);
  const [cap, setCap] = useState(Math.min(start, top));
  const split = useMemo(() => splitAtCap(weeks, cap), [weeks, cap]);
  if (!weeks.length) return null;
  const less = split.reduce((s, w) => s + w.over, 0);
  return (
    <Panel title="What if you'd kept to a weekly limit?">
      <div className="text-[22px] font-semibold tracking-[-0.01em] leading-tight"><Amount value={less} dp={0} /> less deposited</div>
      <p className="text-mute mt-1">Over {weeks.length} {weeks.length === 1 ? "week" : "weeks"}, with a limit of ${cap} a week.</p>
      <input type="range" min={0} max={top} step={5} value={cap} onChange={(e) => setCap(+e.target.value)} aria-label="Weekly limit to try" aria-valuetext={`$${cap} a week`} className="w-full h-11 my-2 cursor-pointer" />
      <CapBars data={split} cap={cap} />
      <p className={cn(note, "mt-3")}>Blue is what you'd still have deposited, grey is what goes over. It counts deposits only, so it can't tell you what those bets would have won or lost.</p>
    </Panel>
  );
}

function Habits({ tx }) {
  const [day, setDay] = useState("");
  const [dot, setDot] = useState("");
  const weeks = useMemo(() => calendar(tx, 26), [tx]);
  const points = useMemo(() => depositPoints(tx), [tx]);
  const pats = useMemo(() => patterns(tx), [tx]);
  const on = (k) => dated(tx).filter((t) => dayKey(t.occurred_at) === k);
  const title = (k) => fmtDay(k, { weekday: "long", day: "numeric", month: "long" });
  return (
    <div className="fade-in grid gap-10">
      <Panel title="Every day, last 26 weeks">
        <CalendarHeat weeks={weeks} value={day} onChange={setDay} />
        {day ? <Picked title={title(day)} rows={on(day)} onClose={() => setDay("")} /> : <p className={cn(note, "mt-3")}>Stronger blue means more deposited. A green dot marks a withdrawal. Tap a day to open it.</p>}
      </Panel>
      <Panel title="Every deposit by time of day">
        <DepositDots data={points} onSelect={setDot} />
        {dot ? <Picked title={title(dot)} rows={on(dot)} onClose={() => setDot("")} /> : points.length > 0 && <p className={cn(note, "mt-3")}>Bigger dots are bigger deposits. Tap one to open that day.</p>}
      </Panel>
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
        <Panel title="Day and time"><Heatmap grid={heatmap(tx)} /></Panel>
        <Panel title="Deposit size"><Bars color="var(--bar)" rows={sizes(tx).map((s) => ({ k: s.name, v: s.sum, lab: `${s.n} · ${money(s.sum, 0)}` }))} /></Panel>
      </div>
      {pats.length > 0 && (
        <Panel title="Patterns">
          <div className="grid md:grid-cols-2 gap-x-12">{pats.map((p) => <div key={p.k} className="py-3 border-b border-line"><div className="font-medium">{p.title}</div><div className={cn("text-[13px] text-mute mt-0.5", p.body.includes("$") && "amt")}>{p.body}</div></div>)}</div>
        </Panel>
      )}
    </div>
  );
}

function Apps({ tx }) {
  const apps = useMemo(() => byApp(tx), [tx]);
  const lines = useMemo(() => appLines(tx), [tx]);
  const undated = tx.length - dated(tx).length;
  return (
    <div className="fade-in grid gap-10">
      <Panel title="Each app over time">
        <AppLines data={lines} />
        <p className={cn(note, "mt-3")}>Pick an app to highlight it.{undated > 0 && ` ${undated} older entries have no exact date, so they're counted below but not on this chart.`}</p>
      </Panel>
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
        <Panel title="Net by app"><Bars rows={apps.map((a) => ({ k: a.app.name, v: a.net }))} /></Panel>
        <Panel title="Deposits by app"><Bars color="var(--bar)" rows={apps.map((a) => ({ k: a.app.name, v: a.dep, lab: money(a.dep, 0) }))} /></Panel>
      </div>
    </div>
  );
}

export default function Insights() {
  const { tx, limit, loading } = useLedger();
  const [tab, setTab] = useState("trends");
  const [app, setApp] = useState("");
  const mine = useMemo(() => (app ? tx.filter((t) => t.app === app) : tx), [tx, app]);
  if (loading) return <Skeleton className="h-96" />;
  return (
    <>
      <h1 className="text-[22px] font-semibold tracking-tight mb-4">Insights</h1>
      <Segmented value={tab} onChange={setTab} options={TABS} className="w-full grid grid-cols-3 md:w-auto md:inline-flex [&>button]:h-11 [&>button]:text-[15px]" />
      <div className="mt-4 mb-8">{tab !== "apps" && <AppFilter value={app} onChange={setApp} />}</div>
      {!tx.length ? <p className="text-mute">Your charts appear here once you've added an entry.</p>
        : tab === "trends" ? <Trends key={app} tx={mine} limit={app ? null : limit} />
        : tab === "habits" ? <Habits key={app} tx={mine} />
        : <Apps tx={tx} />}
    </>
  );
}

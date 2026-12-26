"use client";
import { useEffect, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import { APPS } from "@/lib/apps";
import { addDays, dayKey, fmtDay, fmtMonth, fmtTime, money, signed } from "@/lib/format";
import { TICK, Tip, yfmt } from "./Charts";
import { AppTag, cn, toneOf } from "./ui";

const EASE = { animationDuration: 500, animationEasing: "ease-out" };
const axis = { tick: TICK, tickLine: false, axisLine: false };
const Key = ({ color, children }) => <span className="inline-flex items-center gap-2"><i className="h-[3px] w-4 rounded-full" style={{ background: color }} />{children}</span>;

// This month's running deposits against last month's.
export function PaceChart({ data }) {
  const name = (m) => fmtMonth(m, true).split(" ")[0];
  return (
    <>
      <div style={{ height: 240, touchAction: "pan-y" }}>
        <ResponsiveContainer>
          <LineChart data={data.days} margin={{ top: 10, right: 6, left: 6, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="d" {...axis} ticks={[1, 8, 15, 22, 29]} tickMargin={8} />
            <YAxis orientation="right" {...axis} width={52} tickFormatter={yfmt} />
            <Tooltip cursor={{ stroke: "var(--line2)" }} content={<Tip render={(p) => <><div className="text-mute">Day {p.d}</div>{p.now !== null && <div>{name(data.month)} <b className="num">{money(p.now)}</b></div>}{p.prev !== null && <div>{name(data.prev)} <b className="num">{money(p.prev)}</b></div>}</>} />} />
            <Line type="stepAfter" dataKey="prev" stroke="var(--bar)" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: "var(--bar)", stroke: "none" }} {...EASE} />
            <Line type="stepAfter" dataKey="now" stroke="var(--brand)" strokeWidth={3} strokeLinecap="round" dot={false} activeDot={{ r: 5, fill: "var(--brand)", stroke: "var(--bg)", strokeWidth: 2 }} {...EASE} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="flex gap-5 text-[13px] text-sub mt-3"><Key color="var(--brand)">{name(data.month)}</Key><Key color="var(--bar)">{name(data.prev)}</Key></div>
    </>
  );
}

// Each week split at a chosen cap. No animation, so the bars follow the slider exactly.
export function CapBars({ data, cap }) {
  return (
    <div style={{ height: 200 }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
          <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={24} />
          <YAxis orientation="right" {...axis} width={52} tickFormatter={yfmt} />
          <ReferenceLine y={cap} stroke="var(--brand)" strokeDasharray="4 3" />
          <Tooltip cursor={{ fill: "var(--soft)", stroke: "none" }} content={<Tip render={(p) => <><div className="text-mute">Week of {p.label}</div><div>Deposited <b className="num">{money(p.dep)}</b></div><div>Above the line <b className="num">{money(p.over)}</b></div></>} />} />
          <Bar dataKey="kept" stackId="w" fill="var(--brand)" maxBarSize={26} isAnimationActive={false} />
          <Bar dataKey="over" stackId="w" fill="var(--line2)" maxBarSize={26} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// One square per day. Tap one, or use the arrow keys, to see that day.
export function CalendarHeat({ weeks, value, onChange }) {
  const box = useRef(null);
  useEffect(() => { box.current.scrollLeft = box.current.scrollWidth; }, []); // newest weeks first in view on phones
  const days = weeks.flat().filter(Boolean);
  const max = Math.max(1, ...days.map((d) => d.dep));
  const last = days[days.length - 1].k, focus = value || last;
  const shade = (d) => (d.dep ? `color-mix(in srgb, var(--brand) ${Math.round(22 + Math.sqrt(d.dep / max) * 78)}%, var(--bg))` : "var(--soft2)");

  function move(e) {
    const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = addDays(focus, step);
    if (next < days[0].k || next > last) return;
    onChange(next);
    box.current.querySelector(`[data-day="${next}"]`)?.focus();
  }

  return (
    <div className="flex gap-2">
      <div className="grid grid-rows-7 gap-1 pt-6 text-[13px] text-mute" aria-hidden="true">{["Mon", "", "Wed", "", "Fri", "", "Sun"].map((l, i) => <span key={i} className="h-6 leading-6">{l}</span>)}</div>
      <div ref={box} className="flex-1 min-w-0 overflow-x-auto pb-1 pr-0.5" onKeyDown={move}>
        <div className="grid gap-1 w-max md:w-full" style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(24px, 1fr))` }}>
          {weeks.map((week, w) => {
            const month = week[0].k.slice(0, 7), starts = !w ? weeks[1]?.[0]?.k.slice(0, 7) === month : weeks[w - 1][0].k.slice(0, 7) !== month;
            return (
              <div key={week[0].k} className="grid gap-1">
                <span className="h-5 text-[13px] text-mute whitespace-nowrap w-0">{starts && fmtDay(week[0].k, { month: "short" })}</span>
                {week.map((d, i) => d ? (
                  <button key={d.k} data-day={d.k} tabIndex={d.k === focus ? 0 : -1} aria-pressed={d.k === value} onClick={() => onChange(d.k === value ? "" : d.k)}
                    aria-label={`${fmtDay(d.k, { weekday: "long", day: "numeric", month: "long" })}: ${d.dep ? `${money(d.dep)} deposited` : "no deposits"}`}
                    className={cn("relative h-6 rounded-[6px] transition-[background-color,scale] hover:scale-110 focus-visible:z-10", d.k === value && "outline outline-2 outline-offset-1 outline-ink z-10")} style={{ background: shade(d) }}>
                    {d.wd > 0 && <i className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-up ring-1 ring-bg" />}
                  </button>
                ) : <span key={i} className="h-6" />)}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const clock = (h) => (h === 24 || h === 0 ? "12am" : h === 12 ? "12pm" : h < 12 ? `${h}am` : `${h - 12}pm`);

// Every deposit: date across, time of day up, bigger dot for a bigger amount.
export function DepositDots({ data, onSelect }) {
  if (!data.length) return <p className="text-mute py-6">No deposits with an exact time yet.</p>;
  return (
    <div className="time-axis" style={{ height: 300, touchAction: "pan-y" }}>
      <ResponsiveContainer>
        <ScatterChart margin={{ top: 10, right: 6, left: 6, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis type="number" dataKey="at" domain={["dataMin", "dataMax"]} padding={{ left: 12, right: 12 }} {...axis} minTickGap={48} tickMargin={8} tickFormatter={(v) => fmtDay(new Date(v).toISOString().slice(0, 10))} />
          <YAxis type="number" dataKey="h" orientation="right" domain={[0, 24]} ticks={[0, 6, 12, 18, 24]} {...axis} width={52} tickFormatter={clock} />
          <ZAxis type="number" dataKey="amount" range={[30, 420]} />
          <Tooltip cursor={false} content={<Tip render={(p) => <><div className="text-mute">{fmtDay(dayKey(p.when))}, {fmtTime(p.when)}</div><div>{p.app} <b className="num">{money(p.amount)}</b></div></>} />} />
          <Scatter data={data} fill="var(--brand)" fillOpacity={0.45} stroke="var(--brand)" strokeWidth={1} onClick={(p) => onSelect(dayKey((p.payload || p).when))} className="cursor-pointer" {...EASE} />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}

// Running net of every app. The chosen one is drawn in blue, the rest stay as quiet context.
export function AppLines({ data }) {
  const used = APPS.filter((a) => data.some((r) => r[a.id]));
  const [picked, setPicked] = useState("");
  if (data.length < 2) return <p className="text-mute py-6">Not enough history yet.</p>;
  const last = data[data.length - 1];
  const main = picked || used.reduce((m, a) => (Math.abs(last[a.id]) > Math.abs(last[m.id]) ? a : m)).id;
  return (
    <>
      <div style={{ height: 280, touchAction: "pan-y" }}>
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 10, right: 6, left: 6, bottom: 0 }}>
            <XAxis dataKey="k" tickFormatter={(k) => fmtDay(k)} {...axis} minTickGap={48} tickMargin={14} height={40} />
            <YAxis orientation="right" {...axis} width={52} tickFormatter={yfmt} />
            <ReferenceLine y={0} stroke="var(--line2)" />
            <Tooltip cursor={{ stroke: "var(--line2)" }} content={<Tip render={(p) => <><div className="text-mute mb-1">{fmtDay(p.k)}</div>{used.map((a) => <div key={a.id} className={cn("flex justify-between gap-4", a.id === main ? "font-semibold" : "text-sub")}><span>{a.name}</span><span className="num">{signed(p[a.id])}</span></div>)}</>} />} />
            {used.map((a) => <Line key={a.id} zIndex={a.id === main ? 450 : 400} type="linear" dataKey={a.id} stroke={a.id === main ? "var(--brand)" : "var(--bar)"} strokeOpacity={a.id === main ? 1 : 0.6} strokeWidth={a.id === main ? 3 : 1.5} strokeLinejoin="round" dot={false} activeDot={a.id === main ? { r: 5, fill: "var(--brand)", stroke: "var(--bg)", strokeWidth: 2 } : false} {...EASE} />)}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div role="group" aria-label="Highlight an app" className="grid sm:grid-cols-2 lg:grid-cols-5 gap-1 mt-3">
        {used.map((a) => (
          <button key={a.id} aria-pressed={a.id === main} onClick={() => setPicked(a.id)} className={cn("flex items-center gap-3 h-12 px-3 rounded-[12px] text-left transition-colors", a.id === main ? "bg-brandbg" : "hover:bg-soft")}>
            <AppTag app={a.id} size={24} /><span className={cn("flex-1 truncate", a.id === main && "font-semibold")}>{a.id === "Promo" ? "Promo" : a.name}</span><span className={cn("num text-[13px]", toneOf(last[a.id]))}>{signed(last[a.id], 0)}</span>
          </button>
        ))}
      </div>
    </>
  );
}

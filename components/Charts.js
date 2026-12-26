"use client";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmtDay, fmtMonth, money, signed } from "@/lib/format";
import { BLOCKS } from "@/lib/stats";
import { cn } from "./ui";

export const TICK = { fill: "var(--mute)", fontSize: 13 };
const UP = "var(--up)", DOWN = "var(--down)", GRID = "var(--line)";
export const yfmt = (v) => (Math.abs(v) >= 1000 ? `${v < 0 ? "−" : ""}$${(Math.abs(v) / 1000).toFixed(1)}k` : `${v < 0 ? "−" : ""}$${Math.abs(v)}`);

export function Tip({ active, payload, render }) {
  if (!active || !payload?.length) return null;
  return <div className="bg-surface border border-line2 rounded-[12px] px-3 py-2 text-[13px] shadow-lg text-ink">{render(payload[0].payload)}</div>;
}

// Running balance. Drag or hover along the line to read any day.
export function NetLine({ data, height = 240 }) {
  if (data.length < 2) return <p className="text-mute py-8">Not enough history in this period yet.</p>;
  const last = data[data.length - 1];
  return (
    <div style={{ height, touchAction: "pan-y" }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 10, right: 6, left: 6, bottom: 0 }}>
          <XAxis dataKey="k" tickFormatter={(k) => fmtDay(k)} tick={TICK} tickLine={false} axisLine={false} minTickGap={48} tickMargin={14} height={40} />
          <YAxis orientation="right" tick={TICK} tickLine={false} axisLine={false} width={52} tickFormatter={yfmt} tickCount={4} />
          <ReferenceLine y={0} stroke="var(--line2)" />
          <Tooltip cursor={{ stroke: "var(--line2)" }} content={<Tip render={(p) => <><div className="text-mute">{p.label}</div><div className={cn("amt text-[17px] font-semibold", p.net < 0 ? "text-down" : "text-up")}>{signed(p.net)}</div><div className="text-mute num">{signed(p.day)} that day</div></>} />} />
          <Line type="linear" dataKey="net" stroke="var(--brand)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" dot={false} activeDot={{ r: 5, fill: "var(--brand)", stroke: "var(--bg)", strokeWidth: 2 }} animationDuration={500} animationEasing="ease-out" />
          <ReferenceDot x={last.k} y={last.net} r={4} fill="var(--brand)" stroke="none" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MonthBars({ data }) {
  if (!data.length) return <p className="text-mute py-6">No data yet.</p>;
  const rows = data.map((d) => ({ ...d, label: fmtMonth(d.k) }));
  return (
    <div style={{ height: 220 }}>
      <ResponsiveContainer>
        <BarChart data={rows} margin={{ top: 8, right: 0, left: 0, bottom: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={false} />
          <YAxis orientation="right" tick={TICK} tickLine={false} axisLine={false} width={52} tickFormatter={yfmt} />
          <Tooltip cursor={{ fill: "var(--soft)", stroke: "none" }} content={<Tip render={(p) => <><div className="text-mute">{fmtMonth(p.k, true)}</div><div>In <b className="num">{money(p.dep)}</b></div><div>Out <b className="num">{money(p.wd)}</b></div><div>Net <b className={cn("num", p.net < 0 ? "text-down" : "text-up")}>{signed(p.net)}</b></div></>} />} />
          <Bar dataKey="dep" fill={DOWN} maxBarSize={22} radius={[4, 4, 0, 0]} animationDuration={450} animationEasing="ease-out" />
          <Bar dataKey="wd" fill={UP} maxBarSize={22} radius={[4, 4, 0, 0]} animationDuration={450} animationEasing="ease-out" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Tap a week to open it. Leave limit null when it does not apply (a single app).
export function WeekBars({ data, limit, selected, onSelect }) {
  return (
    <div style={{ height: 240 }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 0, left: 0, bottom: 0 }} className="cursor-pointer" onClick={(s) => { const d = data[Number(s?.activeTooltipIndex)]; if (d) onSelect(d.k); }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={14} />
          <YAxis orientation="right" tick={TICK} tickLine={false} axisLine={false} width={52} tickFormatter={yfmt} />
          {limit !== null && <ReferenceLine y={limit} stroke="var(--brand)" strokeDasharray="4 3" ifOverflow="extendDomain" />}
          <Tooltip cursor={{ fill: "var(--soft)", stroke: "none" }} content={<Tip render={(p) => <><div className="text-mute">Week of {p.label}</div><b className="num">{money(p.dep)}</b> deposited{limit !== null && p.dep > limit && <div className="text-down">{money(p.dep - limit)} over limit</div>}</>} />} />
          <Bar dataKey="dep" maxBarSize={30} radius={[4, 4, 0, 0]} animationDuration={450} animationEasing="ease-out">{data.map((d) => <Cell key={d.k} fill={limit !== null && d.dep > limit ? DOWN : "var(--bar)"} fillOpacity={selected && selected !== d.k ? 0.35 : 1} />)}</Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAYL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export function Heatmap({ grid }) {
  const [sel, setSel] = useState(null);
  const max = Math.max(1, ...grid.flat().map((c) => c.sum));
  if (!grid.flat().some((c) => c.n)) return <p className="text-mute py-6">No timed deposits yet.</p>;
  const cur = sel && grid[sel[0]][sel[1]];
  return (
    <div>
      <div className="grid gap-1 text-[13px] text-mute" style={{ gridTemplateColumns: "32px repeat(6, minmax(0,1fr))" }}>
        <span />
        {BLOCKS.map((b) => <span key={b} className="text-center pb-1 text-[13px]">{b}</span>)}
        {grid.map((row, d) => [
          <span key={"d" + d} className="flex items-center">{DAYS[d]}</span>,
          ...row.map((c, b) => (
            <button key={`${d}-${b}`} onMouseEnter={() => setSel([d, b])} onClick={() => setSel([d, b])}
              aria-label={`${DAYL[d]} ${BLOCKS[b]}: ${c.n} deposits, ${money(c.sum)}`}
              className={cn("h-9 rounded-[8px] text-[13px] transition-colors", sel?.[0] === d && sel?.[1] === b && "outline outline-[1.5px] outline-ink")}
              style={{ background: c.n ? `color-mix(in srgb, var(--brand) ${Math.round(15 + (c.sum / max) * 85)}%, var(--bg))` : "var(--soft2)" }} />
          )),
        ])}
      </div>
      <p className="text-[13px] text-sub mt-3 min-h-5">{cur ? <>{DAYL[sel[0]]} {BLOCKS[sel[1]]}, <b className="num">{cur.n}</b> deposits, <b className="num">{money(cur.sum)}</b></> : "Stronger blue means more deposited. Tap a square to see it."}</p>
    </div>
  );
}

export function Bars({ rows, color }) {
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.v)));
  return (
    <div className="divide-y divide-line">
      {rows.map((r) => (
        <div key={r.k} className="grid items-center gap-3 py-3 text-[15px]" style={{ gridTemplateColumns: "96px minmax(0,1fr) 96px" }}>
          <span className="truncate">{r.k}</span>
          <span className="h-2 bg-soft2 rounded-full overflow-hidden"><i className="grow-x block h-full rounded-full" style={{ width: `${(Math.abs(r.v) / max) * 100}%`, background: color || (r.v < 0 ? DOWN : UP) }} /></span>
          <span className={cn("num text-right", !color && (r.v < 0 ? "text-down" : "text-up"))}>{r.lab ?? signed(r.v)}</span>
        </div>
      ))}
    </div>
  );
}

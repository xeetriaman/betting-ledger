"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Plus } from "@phosphor-icons/react";
import { appBySlug } from "@/lib/apps";
import { useLedger } from "@/lib/ledger";
import { dayKey, fmtDay, fmtMonth, money, signed } from "@/lib/format";
import { cumulative, dated, heatmap, inRange, monthly, patterns, promoSites, sizes, totals } from "@/lib/stats";
import { Bars, Heatmap, MonthBars, NetLine } from "@/components/Charts";
import DataTable from "@/components/DataTable";
import TxTable from "@/components/TxTable";
import { AppTag, Button, Kpis, Panel, Segmented, Skeleton, cn, toneOf } from "@/components/ui";

const RANGES = [["all", "All"], ["90d", "90 days"], ["30d", "30 days"]];
const moneyCol = (id, header, key) => ({ id, header, accessorKey: key, meta: { align: "right", className: key === "wd" && "max-sm:hidden" }, cell: ({ getValue }) => <span className="num">{money(getValue())}</span> });
const netCol = { id: "net", header: "Net", accessorKey: "net", meta: { align: "right" }, cell: ({ getValue }) => <span className={cn("num font-semibold", toneOf(getValue()))}>{signed(getValue())}</span> };
const monthCols = [{ id: "m", header: "Month", accessorKey: "k", cell: ({ getValue }) => fmtMonth(getValue()) }, moneyCol("in", "Deposited", "dep"), moneyCol("out", "Withdrawn", "wd"), netCol];
const siteCols = [{ id: "name", header: "Promo app", accessorKey: "name", cell: ({ row: { original: s } }) => <span className="inline-flex items-center gap-3"><AppTag app="Promo" name={s.name} size={28} />{s.name}</span> }, moneyCol("in", "Deposited", "dep"), moneyCol("out", "Withdrawn", "wd"), netCol];

export default function AppPage() {
  const { app: slug } = useParams();
  const app = appBySlug(slug);
  const { tx, loading, setSheet } = useLedger();
  const [range, setRange] = useState("all");
  const [site, setSite] = useState("");

  const mine = useMemo(() => tx.filter((t) => app && t.app === app.id && (!site || t.promo === site)), [tx, app, site]);
  const scoped = useMemo(() => inRange(mine, range), [mine, range]);
  const sites = useMemo(() => (app?.id === "Promo" ? promoSites(tx) : []), [tx, app]);
  if (!app) return <p>App not found. <Link className="underline" href="/">Back to overview</Link></p>;
  if (loading) return <div className="grid gap-4"><Skeleton className="h-24" /><Skeleton className="h-72" /></div>;

  const t = totals(scoped);
  const deps = scoped.filter((x) => x.type === "deposit");
  const biggest = deps.reduce((m, x) => Math.max(m, Number(x.amount)), 0);
  const lastDep = mine.find((x) => x.type === "deposit");
  const months = monthly(dated(scoped));
  const pats = patterns(scoped);

  return (
    <>
      <div className="text-[13px] text-mute mb-3"><Link href="/" className="hover:text-ink">Overview</Link> / {app.name}{site && ` / ${site}`}</div>
      <div className="flex flex-wrap items-center gap-3 mb-8">
        <AppTag app={app.id} size={44} />
        <div className="flex-1 min-w-[160px]"><h1 className="text-[22px] font-semibold tracking-tight leading-tight">{site || app.name}</h1><div className="text-[13px] text-mute">{t.nDep} deposits, {t.nWd} withdrawals</div></div>
        <Segmented value={range} onChange={setRange} options={RANGES} className="order-last w-full grid grid-cols-3 md:order-none md:w-auto md:inline-flex" />
        <Button size="sm" onClick={() => setSheet({ mode: "add", preset: { app: app.id, promo: site } })}><Plus size={16} weight="bold" />Add</Button>
      </div>

      <Kpis cols="md:grid-cols-6" items={[
        { label: "Net", value: signed(t.net), tone: toneOf(t.net) },
        { label: "Deposited", value: money(t.dep) },
        { label: "Withdrawn", value: money(t.wd) },
        { label: "Back per $1", value: t.dep ? "$" + (t.wd / t.dep).toFixed(2) : "—", tone: t.dep ? (t.wd / t.dep < 1 ? "text-down" : "text-up") : "" },
        { label: "Avg deposit", value: t.nDep ? money(t.dep / t.nDep) : "—", sub: biggest ? `Max ${money(biggest)}` : "" },
        { label: "Last deposit", value: lastDep ? fmtDay(dayKey(lastDep.occurred_at)) : "—" },
      ]} />

      <Panel className="mt-10" title="Running balance"><NetLine data={cumulative(scoped)} /></Panel>

      {sites.length > 0 && (
        <Panel className="mt-10" title={`Promo apps (${sites.length})`} right={site && <button className="text-[13px] text-sub" onClick={() => setSite("")}>Clear filter</button>}>
          <DataTable columns={siteCols} data={sites} initialSort={[{ id: "net", desc: true }]} onRowClick={(s) => setSite(site === s.name ? "" : s.name)} />
        </Panel>
      )}

      <div className="grid gap-x-12 gap-y-10 mt-10 lg:grid-cols-2">
        <Panel title="Month by month">
          <MonthBars data={months} />
          <DataTable columns={monthCols} data={[...months].reverse()} />
        </Panel>
        <div className="grid gap-10 content-start">
          <Panel title="When you deposit" right={<span className="text-[13px] text-mute">{deps.filter((d) => !d.approx).length} timed</span>}><Heatmap grid={heatmap(scoped)} /></Panel>
          <Panel title="Deposit size"><Bars color="var(--bar)" rows={sizes(scoped).map((s) => ({ k: s.name, v: s.sum, lab: `${s.n} · ${money(s.sum, 0)}` }))} /></Panel>
        </div>
      </div>

      {pats.length > 0 && (
        <Panel className="mt-10" title="Patterns">
          <div className="grid md:grid-cols-2 gap-x-12">
            {pats.map((p) => <div key={p.k} className="py-3 border-b border-line"><div className="font-medium text-[13px] leading-snug">{p.title}</div><div className={cn("text-[13px] text-mute mt-1", p.body.includes("$") && "amt")}>{p.body}</div></div>)}
          </div>
        </Panel>
      )}

      <Panel className="mt-10" title={`Transactions (${scoped.length})`}><TxTable rows={scoped} limit={200} /></Panel>
    </>
  );
}

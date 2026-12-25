"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FileArrowUp, Plus, ScanSmiley, X } from "@phosphor-icons/react";
import { useLedger } from "@/lib/ledger";
import { fmtDay, money, signed, todayKey } from "@/lib/format";
import { byApp, cumulative, dated, inRange, thisWeek, totals } from "@/lib/stats";
import { friendlyWebAuthnError, hasPasskeyHere, passkeySupported, registerPasskey } from "@/lib/passkey";
import { NetLine } from "@/components/Charts";
import DataTable from "@/components/DataTable";
import TxTable from "@/components/TxTable";
import { AppTag, Button, Panel, Segmented, Skeleton, cn, toneOf } from "@/components/ui";

const RANGES = [["week", "Week"], ["month", "Month"], ["30d", "30 days"], ["all", "All"]];
const NET = { week: "Net this week", month: "Net this month", "30d": "Net, last 30 days", all: "Net, all time" };

function FaceStrip() {
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => { try { setShow(passkeySupported() && !hasPasskeyHere() && localStorage.getItem("ledger.faceid.skip") !== "1"); } catch {} }, []);
  if (!show) return null;
  return (
    <div className="flex items-center gap-3 rounded-[12px] px-4 py-3 mb-6 bg-brandbg">
      <ScanSmiley size={22} className="text-brand" />
      <span className="flex-1 text-[15px]">{msg || "Turn on Face ID to sign in without a password."}</span>
      <Button size="sm" onClick={async () => { try { await registerPasskey(); setShow(false); } catch (e) { setMsg(friendlyWebAuthnError(e)); } }}>Turn on</Button>
      <button aria-label="Dismiss" className="text-mute" onClick={() => { try { localStorage.setItem("ledger.faceid.skip", "1"); } catch {} setShow(false); }}><X size={16} weight="bold" /></button>
    </div>
  );
}

export default function Overview() {
  const router = useRouter();
  const { tx, limit, loading, error, setSheet } = useLedger();
  const [range, setRange] = useState("all");
  const scoped = useMemo(() => inRange(tx, range), [tx, range]);
  const t = useMemo(() => totals(scoped), [scoped]);
  const curve = useMemo(() => cumulative(scoped), [scoped]);
  const apps = useMemo(() => byApp(tx), [tx]);
  const week = useMemo(() => thisWeek(tx), [tx]);
  const allDep = apps.reduce((s, a) => s + a.dep, 0) || 1;
  const today = todayKey();

  const appCols = useMemo(() => [
    { id: "app", header: "App", accessorFn: (r) => r.app.name, cell: ({ row: { original: r } }) => <span className="inline-flex items-center gap-3 font-medium"><AppTag app={r.app.id} size={28} />{r.app.name}</span> },
    { id: "n", header: "Count", accessorKey: "nDep", meta: { align: "right", className: "hidden md:table-cell" }, cell: ({ getValue }) => <span className="num text-sub">{getValue()}</span> },
    { id: "in", header: "Deposited", accessorKey: "dep", meta: { align: "right" }, cell: ({ getValue }) => <span className="num">{money(getValue(), 0)}</span> },
    { id: "out", header: "Withdrawn", accessorKey: "wd", meta: { align: "right", className: "hidden sm:table-cell" }, cell: ({ getValue }) => <span className="num">{money(getValue(), 0)}</span> },
    { id: "net", header: "Net", accessorKey: "net", meta: { align: "right", className: "max-md:pr-0" }, cell: ({ getValue }) => <span className={cn("num font-semibold", toneOf(getValue()))}>{signed(getValue())}</span> },
    { id: "share", header: "Share of deposits", accessorFn: (r) => r.dep, meta: { align: "right", className: "hidden md:table-cell w-[170px]" },
      cell: ({ getValue }) => { const p = (getValue() / allDep) * 100; return <span className="inline-flex items-center gap-2 justify-end w-full"><span className="h-1.5 w-16 bg-soft2 rounded-full overflow-hidden"><i className="block h-full rounded-full bg-brand" style={{ width: `${p}%` }} /></span><span className="num text-sub w-9">{p.toFixed(0)}%</span></span>; } },
  ], [allDep]);

  if (loading) return <div className="grid gap-4"><Skeleton className="h-24" /><Skeleton className="h-72" /><Skeleton className="h-60" /></div>;
  if (!tx.length && !error) return (
    <>
      <FaceStrip />
      <section className="py-10 md:py-16 max-w-[520px]">
        <h1 className="text-[22px] font-semibold tracking-tight">Your ledger is empty</h1>
        <p className="text-sub mt-2 leading-relaxed">Bring in your history from a bookmaker statement, CSV or screenshot, or log your first deposit by hand. Everything stays in your account only.</p>
        <div className="flex flex-col sm:flex-row gap-2 mt-6">
          <Link href="/import" className="sm:flex-1"><Button size="lg" className="w-full"><FileArrowUp size={17} />Import a statement</Button></Link>
          <Button size="lg" variant="outline" className="sm:flex-1" onClick={() => setSheet({ mode: "add" })}><Plus size={17} weight="bold" />Add an entry</Button>
        </div>
      </section>
    </>
  );
  const dayMax = Math.max(limit / 2, ...week.days.map((d) => d.dep), 1);

  return (
    <>
      <h1 className="text-[22px] font-semibold tracking-tight mb-6">Overview</h1>
      {error && <div className="bg-downbg text-downink rounded-[12px] px-4 py-3 mb-6" role="alert">{error}</div>}
      <FaceStrip />

      <section aria-label="Profit and loss">
        <div className="label">{NET[range]}</div>
        <div className={cn("whitespace-nowrap text-[42px] font-semibold tracking-[-0.02em] leading-[1.15]", toneOf(t.net))}>{signed(t.net)}</div>
        <div className="text-mute text-[13px] mb-4">Deposited {money(t.dep)}, withdrew {money(t.wd)}</div>
        <NetLine key={range} data={curve} />
        <Segmented value={range} onChange={setRange} options={RANGES} className="mt-3 w-full md:w-auto grid grid-cols-4 md:inline-flex" />
      </section>

      <div className="grid gap-x-12 gap-y-10 mt-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title="Apps" right={<Link href="/insights" className="text-[13px] font-semibold text-brand hover:underline underline-offset-4">Compare</Link>}>
          <DataTable columns={appCols} data={apps} initialSort={[{ id: "in", desc: true }]} onRowClick={(r) => router.push(`/apps/${r.app.slug}`)} />
        </Panel>
        <Panel title="This week" right={<span className={cn("num text-[15px] font-semibold", week.total > limit ? "text-down" : "text-sub")}>{money(week.total)}</span>}>
          <div className="grid grid-cols-7 gap-1.5 items-end h-32">
            {week.days.map((d, i) => (
              <div key={d.k} className="flex flex-col items-center justify-end h-full gap-1" title={`${fmtDay(d.k)} ${money(d.dep)}`}>
                <span className="num text-[13px] text-mute">{d.dep ? Math.round(d.dep) : ""}</span>
                <span className={cn("w-full max-w-8 rounded-[6px]", d.dep > limit ? "bg-down" : d.dep ? "bg-bar" : "bg-soft2")} style={{ height: Math.max(3, Math.round((d.dep / dayMax) * 72)) }} />
                <span className={cn("text-[13px]", d.k === today ? "text-ink font-semibold" : "text-mute")}>{"MTWTFSS"[i]}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 h-2 bg-soft2 rounded-full overflow-hidden"><i className={cn("block h-full rounded-full", week.total > limit ? "bg-down" : "bg-fill")} style={{ width: `${Math.min(100, (week.total / (limit || 1)) * 100)}%` }} /></div>
          <div className="flex justify-between text-[13px] text-mute mt-2"><span className="num">{week.total > limit ? `${money(week.total - limit)} over` : `${money(limit - week.total)} left`}</span><span className="num">Limit {money(limit, 0)}</span></div>
        </Panel>
      </div>

      <Panel className="mt-10" title="Recent activity" right={<Link href="/activity" className="text-[13px] font-semibold text-brand hover:underline underline-offset-4">See all</Link>}>
        <TxTable rows={dated(tx)} limit={10} />
      </Panel>
    </>
  );
}

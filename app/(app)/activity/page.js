"use client";
import { useMemo, useState } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { APPS, label } from "@/lib/apps";
import { useLedger } from "@/lib/ledger";
import { money, signed } from "@/lib/format";
import { totals } from "@/lib/stats";
import TxTable from "@/components/TxTable";
import { AppTag, Button, Kpis, Panel, Segmented, Skeleton, cn, toneOf } from "@/components/ui";

export default function Activity() {
  const { tx, loading } = useLedger();
  const [q, setQ] = useState("");
  const [app, setApp] = useState("");
  const [type, setType] = useState("all");
  const [more, setMore] = useState(100);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return tx.filter((t) => (!app || t.app === app) && (type === "all" || t.type === type) &&
      (!s || label(t).toLowerCase().includes(s) || (t.note || "").toLowerCase().includes(s) || String(t.amount).includes(s)));
  }, [tx, q, app, type]);
  const t = totals(rows);
  if (loading) return <Skeleton className="h-96" />;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <h1 className="text-[22px] font-semibold tracking-tight">Activity</h1>
        <Segmented value={type} onChange={setType} options={[["all", "All"], ["deposit", "Deposits"], ["withdrawal", "Withdrawals"]]} />
      </div>
      <div className="grid gap-3 mb-8">
        <label className="relative flex-1"><MagnifyingGlass size={20} className="absolute left-3 top-3 text-mute" />
          <input className="h-11 w-full rounded-[12px] border border-line2 bg-surface pl-10 pr-3 text-[16px] placeholder:text-mute outline-none focus:border-brand" placeholder="Search app, note or amount" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        </label>
        <div className="flex gap-2 overflow-x-auto -mx-5 px-5 md:mx-0 md:px-0">
          <button onClick={() => setApp("")} className={cn("h-10 px-4 rounded-[12px] border text-[13px]", !app ? "bg-brandbg border-transparent text-brand font-semibold" : "border-line2 text-sub")}>All</button>
          {APPS.map((a) => <button key={a.id} onClick={() => setApp(app === a.id ? "" : a.id)} className={cn("h-10 px-3 rounded-[12px] border text-[13px] inline-flex items-center gap-2 whitespace-nowrap", app === a.id ? "bg-brandbg border-transparent text-brand font-semibold" : "border-line2 text-sub")}><AppTag app={a.id} size={20} />{a.id === "Promo" ? "Promo" : a.name}</button>)}
        </div>
      </div>
      <Kpis cols="md:grid-cols-4" className="mb-8" items={[
        { label: "Entries", value: rows.length },
        { label: "Deposited", value: money(t.dep) },
        { label: "Withdrawn", value: money(t.wd) },
        { label: "Net", value: signed(t.net), tone: toneOf(t.net) },
      ]} />
      <Panel title="Transactions" right={<span className="text-[13px] text-mute">Tap a row to edit</span>}><TxTable rows={rows} limit={more} /></Panel>
      {rows.length > more && <Button variant="outline" className="w-full mt-3" onClick={() => setMore(more + 200)}>Show more</Button>}
    </>
  );
}

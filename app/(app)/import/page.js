"use client";
import { useMemo, useState } from "react";
import { Download, FileUp, Loader2, Undo2, X } from "lucide-react";
import { APPS, PROMO_APPS, label } from "@/lib/apps";
import { useLedger } from "@/lib/ledger";
import { readFile, stopOcr } from "@/lib/extract";
import { markDuplicates, parseCsv, parseText, toCsv } from "@/lib/importers";
import { dayKey, fmtDay, fmtTime, money } from "@/lib/format";
import { AppTag, Button, Panel, cn } from "@/components/ui";

const day = (iso) => fmtDay(dayKey(iso), { day: "numeric", month: "short", year: "2-digit" });

const field = "h-10 w-full rounded-[10px] border border-line2 bg-surface px-3 text-[16px] md:text-[14px] outline-none focus:border-brand";
const SAMPLE_HINT = "bet365 and Ladbrokes/Neds statements (PDF), Sportsbet's transaction CSV, any CSV with date and amount columns, or screenshots of an app's deposit/withdrawal list.";

// A staged row is ready when it knows its app (and the promo name for promo apps).
const resolve = (f, r) => ({ ...r, app: r.app || f.app, promo: (r.app || f.app) === "Promo" ? (r.promo || f.promo).trim().slice(0, 40) : null });
const ready = (r) => r.app && (r.app !== "Promo" || r.promo) && r.amount > 0 && r.amount < 1e6 && !Number.isNaN(Date.parse(r.occurred_at));

export default function Import() {
  const { tx, addMany, removeImport, notify } = useLedger();
  const [files, setFiles] = useState([]);
  const [picked, setPicked] = useState({}); // row key → include, overriding the default
  const [busy, setBusy] = useState(false);
  const patch = (id, p) => setFiles((fs) => fs.map((f) => (f.id === id ? { ...f, ...p } : f)));

  async function add(list) {
    const staged = [...list].map((file) => ({ id: crypto.randomUUID(), file, name: file.name, status: "reading", progress: 0, rows: [], app: "", promo: "" }));
    setFiles((fs) => [...fs, ...staged]);
    for (const s of staged) {
      try {
        const got = await readFile(s.file, (p) => patch(s.id, { progress: p }));
        const out = got.kind === "csv" ? parseCsv(got.data, got.fields) : parseText(got.text);
        patch(s.id, { status: "done", format: out.format, app: out.app || "", rows: out.rows.map((r, i) => ({ ...r, key: `${s.id}:${i}` })) });
      } catch (e) {
        patch(s.id, { status: "error", error: e.message || "Couldn't read this file." });
      }
    }
    stopOcr();
  }

  // Each file is checked against the ledger and against rows staged above it.
  const view = useMemo(() => {
    const seen = [...tx];
    return files.map((f) => {
      const rows = markDuplicates(f.rows.map((r) => resolve(f, r)), seen).map((r) => ({ ...r, on: picked[r.key] ?? !r.duplicate }));
      seen.push(...rows.filter((r) => r.on && r.app));
      return { ...f, rows };
    });
  }, [files, tx, picked]);

  const chosen = view.flatMap((f) => f.rows.filter((r) => r.on));
  const valid = chosen.filter(ready);
  const blocked = chosen.length - valid.length;
  const sum = (t) => valid.filter((r) => r.type === t).reduce((s, r) => s + r.amount, 0);

  function download() {
    const url = URL.createObjectURL(new Blob([toCsv(valid)], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "ledger-import.csv" }).click();
    URL.revokeObjectURL(url);
  }

  async function save() {
    const importId = crypto.randomUUID();
    const rows = valid.map(({ app, promo, type, amount, occurred_at, approx, note }) => ({ app, promo, type, amount, occurred_at, approx, note: note?.slice(0, 200) || null, source: "import", import_id: importId }));
    setBusy(true);
    try {
      await addMany(rows);
      setFiles([]); setPicked({});
      notify(`Imported ${rows.length} ${rows.length === 1 ? "entry" : "entries"}`, () => removeImport(importId).catch((e) => notify(e.message)));
    } catch (e) { notify(e.message); }
    setBusy(false);
  }

  const imports = useMemo(() => {
    const m = new Map();
    for (const t of tx) if (t.import_id) {
      const g = m.get(t.import_id) || { id: t.import_id, at: t.created_at, n: 0, apps: new Set(), net: 0 };
      g.n++; g.apps.add(label(t)); g.net += (t.type === "withdrawal" ? 1 : -1) * Number(t.amount);
      m.set(t.import_id, g);
    }
    return [...m.values()].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 6);
  }, [tx]);

  return (
    <>
      <div className="mb-4">
        <h1 className="text-[22px] font-semibold tracking-tight">Import</h1>
        <p className="text-sub text-[13.5px] mt-1 max-w-[640px]">Files are read on this device. Nothing is saved until you press Import, and entries already in your ledger are left unticked.</p>
      </div>

      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}
        className="flex flex-col items-center justify-center text-center gap-2 border border-dashed border-line2 rounded-[10px] bg-soft px-4 py-8 cursor-pointer hover:border-brand"
      >
        <FileUp size={22} className="text-brand" />
        <span className="font-medium text-[14.5px]">Choose statements or screenshots</span>
        <span className="text-mute text-[12.5px] max-w-[520px]">{SAMPLE_HINT}</span>
        <input type="file" multiple accept=".pdf,.csv,image/*" className="sr-only" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      </label>

      <div className="grid gap-4 mt-4">
        {view.map((f) => <FileCard key={f.id} f={f} onPatch={(p) => patch(f.id, p)} onRemove={() => setFiles((fs) => fs.filter((x) => x.id !== f.id))} onToggle={(k, v) => setPicked((p) => ({ ...p, [k]: v }))} />)}
      </div>

      {chosen.length > 0 && (
        <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] md:bottom-4 mt-4 z-20 border border-line2 rounded-[10px] bg-surface shadow-[0_10px_30px_-16px_rgba(0,0,0,.35)] px-3 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="text-[13px]"><b className="num">{valid.length}</b> to import</span>
          <span className="num text-[13px] text-sub">In {money(sum("deposit"))} · Out {money(sum("withdrawal"))}</span>
          {blocked > 0 && <span className="text-[12.5px] text-downink">{blocked} need an app</span>}
          <span className="flex-1" />
          <Button size="sm" variant="outline" disabled={!valid.length} onClick={download}><Download size={14} />CSV</Button>
          <Button size="sm" disabled={!valid.length || busy} onClick={save}>{busy && <Loader2 size={14} className="animate-spin" />}Import {valid.length}</Button>
        </div>
      )}

      {imports.length > 0 && (
        <Panel title="Recent imports" className="mt-6" flush>
          <ul className="divide-y divide-line">
            {imports.map((g) => (
              <li key={g.id} className="flex items-center gap-3 px-3 py-2.5 text-[13px]">
                <span className="num text-sub w-[92px] shrink-0">{day(g.at)}</span>
                <span className="flex-1 min-w-0 truncate">{g.n} entries · {[...g.apps].join(", ")}</span>
                <Button size="sm" variant="ghost" onClick={() => confirm(`Remove all ${g.n} entries from this import?`) && removeImport(g.id).then(() => notify("Import removed")).catch((e) => notify(e.message))}><Undo2 size={14} />Undo</Button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}

function FileCard({ f, onPatch, onRemove, onToggle }) {
  const status = f.status === "reading" ? `Reading${f.progress ? ` ${Math.round(f.progress * 100)}%` : "…"}` : f.status === "error" ? "Couldn't read" : f.format || "Nothing found";
  return (
    <Panel
      title={<span className="normal-case tracking-normal text-[13px] text-ink font-medium">{f.name}</span>}
      right={<><span className={cn("text-[12px]", f.status === "error" || (f.status === "done" && !f.rows.length) ? "text-downink" : "text-sub")}>{status}</span><button aria-label={`Remove ${f.name}`} onClick={onRemove} className="text-mute hover:text-ink"><X size={15} /></button></>}
      flush
    >
      {f.status === "error" && <p className="px-3 py-3 text-[13px] text-sub">{f.error}</p>}
      {f.status === "done" && !f.rows.length && <p className="px-3 py-3 text-[13px] text-sub">No deposits or withdrawals found. For screenshots, crop to the transaction list; for PDFs, use the statement the bookmaker emails or lets you download.</p>}
      {f.rows.length > 0 && (
        <>
          {!f.rows.some((r) => r.app && r.app !== f.app) && (
            <div className="px-3 py-3 border-b border-line grid gap-2 md:grid-cols-[auto_1fr] md:items-center">
              <span className={cn("text-[12.5px]", !f.app ? "text-downink font-medium" : "text-sub")}>{f.app ? "App" : "Which app is this from?"}</span>
              <div className="flex flex-wrap gap-1.5">
                {APPS.map((a) => <button key={a.id} onClick={() => onPatch({ app: a.id })} className={cn("h-8 px-2.5 rounded-[8px] border text-[12.5px] inline-flex items-center gap-1.5", f.app === a.id ? "bg-grad border-transparent" : "border-line2 text-sub bg-surface")}><AppTag app={a.id} size={16} />{a.id === "Promo" ? "Promo" : a.name}</button>)}
              </div>
              {f.app === "Promo" && <><span className="text-[12.5px] text-sub">Promo app</span>
                <input list="promo-apps" className={cn(field, "max-w-[280px]")} value={f.promo} onChange={(e) => onPatch({ promo: e.target.value })} placeholder="e.g. Boost Bet" aria-label="Promo app name" />
                <datalist id="promo-apps">{PROMO_APPS.map((p) => <option key={p} value={p} />)}</datalist></>}
            </div>
          )}
          <div className="max-h-[360px] overflow-y-auto">
            <table className="w-full text-[13px]">
              <tbody className="divide-y divide-line">
                {f.rows.map((r) => (
                  <tr key={r.key} className={cn(!r.on && "text-mute")}>
                    <td className="pl-3 py-2 w-8"><input type="checkbox" className="h-4 w-4 accent-[var(--brand1)]" checked={r.on} onChange={(e) => onToggle(r.key, e.target.checked)} aria-label="Include" /></td>
                    <td className="py-2 num whitespace-nowrap">{day(r.occurred_at)}<span className="text-mute ml-2 hidden sm:inline">{r.approx ? "month" : fmtTime(r.occurred_at)}</span></td>
                    <td className="py-2 px-2 hidden sm:table-cell">{r.type === "deposit" ? "Deposit" : "Withdrawal"}</td>
                    <td className="py-2 px-2 text-right whitespace-nowrap"><span className={cn("num", r.on && (r.type === "deposit" ? "text-down" : "text-up"))}>{r.type === "deposit" ? "−" : "+"}{money(r.amount)}</span></td>
                    <td className="py-2 pr-3 text-right text-[11.5px] text-mute whitespace-nowrap">{r.duplicate ? "Already in ledger" : r.approx ? "Month total" : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Panel>
  );
}

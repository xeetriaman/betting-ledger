"use client";
// Full-screen entry form. Not a bottom drawer: the iPhone keyboard breaks drawers in Home Screen apps,
// so the form sits at the top with Save always visible above the keyboard.
import { useEffect, useMemo, useState } from "react";
import { Trash, Warning } from "@phosphor-icons/react";
import { APPS, PROMO_APPS, label } from "@/lib/apps";
import { useLedger } from "@/lib/ledger";
import { dayKey, fmtDay, fromLocalInput, money, toLocalInput, todayKey, weekKey } from "@/lib/format";
import { thisMonth, thisWeek } from "@/lib/stats";
import { AppTag, Button, Segmented, cn } from "./ui";

const field = "h-12 w-full min-w-0 rounded-[12px] border border-line2 bg-surface px-3 text-[16px] outline-none focus:border-brand";

export default function EntrySheet() {
  const { sheet, setSheet, tx, limit, settings, onBreak, add, update, remove, notify } = useLedger();
  const editing = sheet?.mode === "edit" ? sheet.row : null;
  const [type, setType] = useState("deposit");
  const [app, setApp] = useState("bet365");
  const [promo, setPromo] = useState("");
  const [amount, setAmount] = useState("");
  const [when, setWhen] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);
  const [wait, setWait] = useState(null); // seconds left in the pause; null = not started

  useEffect(() => {
    if (!sheet) return;
    const r = editing;
    setType(r?.type || sheet.preset?.type || "deposit");
    const from = r || (sheet.preset?.app ? sheet.preset : tx.find((t) => t.source === "app")) || {}; // new entries start on the app used last
    setApp(from.app || "bet365");
    setPromo(from.promo || "");
    setAmount(r ? String(Number(r.amount)) : "");
    setWhen(toLocalInput(r?.occurred_at || new Date()));
    setNote(r?.note || "");
    setErr(""); setConfirmDel(false); setBusy(false); setWait(null);
    const html = document.documentElement, prev = html.style.overflow;
    html.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && setSheet(null);
    window.addEventListener("keydown", onKey);
    return () => { html.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [sheet, editing, setSheet]);

  useEffect(() => {
    if (!wait) return;
    const id = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  // Recently used promo apps first, then the rest of the list; typing filters it.
  const promos = useMemo(() => {
    const s = [];
    for (const t of tx) if (t.app === "Promo" && t.promo && !s.includes(t.promo)) s.push(t.promo);
    const all = [...s, ...PROMO_APPS.filter((p) => !s.includes(p))];
    const q = promo.trim().toLowerCase();
    return q && !all.some((p) => p.toLowerCase() === q) ? all.filter((p) => p.toLowerCase().includes(q)) : all;
  }, [tx, promo]);
  const week = useMemo(() => thisWeek(tx).total, [tx]);
  const monthLoss = useMemo(() => -thisMonth(tx).net, [tx]);
  if (!sheet) return null;

  const value = Math.round(parseFloat(amount) * 100) / 100;
  const valid = value > 0 && value < 1e6 && (app !== "Promo" || promo.trim()) && when;
  // Limits only apply to new deposits dated in the current week or month, not to old ones being caught up.
  const day = when ? dayKey(fromLocalInput(when)) : "";
  const newDeposit = type === "deposit" && !editing && value > 0;
  const cap = settings.monthly_loss_cap;
  const overWeek = newDeposit && day >= weekKey(new Date()) ? week + value - limit : 0;
  const overMonth = newDeposit && cap && day.slice(0, 7) === todayKey().slice(0, 7) ? monthLoss + value - cap : 0;
  const warnings = [
    newDeposit && onBreak && day === todayKey() && <>You're on a break until <b>{fmtDay(settings.break_until, { weekday: "long", day: "numeric", month: "long" })}</b>.</>,
    overWeek > 0.004 && <>This puts you <b className="num">{money(overWeek)}</b> over your {money(limit, 0)} weekly limit.</>,
    overMonth > 0.004 && <>This could put you <b className="num">{money(overMonth)}</b> past your {money(cap, 0)} monthly loss cap.</>,
  ].filter(Boolean);
  const paused = warnings.length > 0 && wait !== 0;
  const saveLabel = busy ? "Saving…" : wait > 0 && paused ? `Wait ${wait}s` : null;

  async function save(e) {
    e?.preventDefault();
    if (!valid || busy) return;
    document.activeElement?.blur();
    if (paused) { if (wait === null) setWait(10); return; }
    setBusy(true); setErr("");
    const row = { type, app, promo: app === "Promo" ? promo.trim().slice(0, 40) : null, amount: value, occurred_at: fromLocalInput(when), note: note.trim().slice(0, 200) || null };
    try {
      if (editing) { await update(editing.id, row); notify("Changes saved"); }
      else { const saved = await add({ ...row, source: "app" }); notify(`${type === "deposit" ? "Deposit" : "Withdrawal"} saved`, async () => { await remove(saved.id); notify("Undone"); }); }
      setSheet(null);
    } catch (e2) { setErr(e2.message); setBusy(false); }
  }

  async function del() {
    if (!confirmDel) return setConfirmDel(true);
    setBusy(true);
    try { const old = await remove(editing.id); setSheet(null); notify("Entry deleted", async () => { const { id, user_id, created_at, ...rest } = old; await add(rest); notify("Restored"); }); }
    catch (e2) { setErr(e2.message); setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-bg sheet-in" role="dialog" aria-modal="true" aria-label={editing ? "Edit entry" : "New entry"}>
      <header className="shrink-0 border-b border-line pt-[env(safe-area-inset-top)]">
        <div className="mx-auto max-w-[560px] h-14 px-5 grid grid-cols-[1fr_auto_1fr] items-center">
          <button type="button" className="justify-self-start text-[15px] font-semibold text-brand" onClick={() => setSheet(null)}>Cancel</button>
          <h2 className="text-[17px] font-semibold">{editing ? "Edit entry" : "New entry"}</h2>
          <Button size="sm" className="justify-self-end px-4" onClick={save} disabled={!valid || busy || (paused && wait > 0)}>{saveLabel || "Save"}</Button>
        </div>
      </header>

      <form onSubmit={save} className="flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-[560px] px-5 py-5 pb-[calc(24px+env(safe-area-inset-bottom))] grid gap-6">
          <Segmented value={type} onChange={setType} options={[["deposit", "Deposit"], ["withdrawal", "Withdrawal"]]} className="w-full grid grid-cols-2 [&>button]:h-11 [&>button]:text-[15px]" />

          <div>
            <div className="label mb-1">{type === "deposit" ? "Deposit amount" : "Withdrawal amount"}</div>
            <div className="flex items-baseline gap-1">
              <span className="text-[42px] font-semibold text-mute">$</span>
              <input autoFocus={!editing} inputMode="decimal" enterKeyHint="done" placeholder="0.00" value={amount} aria-label="Amount in dollars"
                onChange={(e) => { setWait(null); setAmount(e.target.value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1").replace(/(\.\d{2}).+/, "$1")); }}
                className={cn("h-14 flex-1 min-w-0 w-full bg-transparent text-[42px] font-semibold tracking-[-0.02em] outline-none placeholder:text-line2", type === "deposit" ? "text-down" : "text-up")} />
            </div>
            <div className="grid grid-cols-4 gap-2 mt-2">
              {[10, 20, 50, 100].map((v) => <button type="button" key={v} onClick={() => { setWait(null); setAmount(String(Math.round(((parseFloat(amount) || 0) + v) * 100) / 100)); }} className="h-11 rounded-[12px] bg-soft2 num text-[15px] font-medium active:scale-95 transition-transform">+{v}</button>)}
            </div>
          </div>

          <div>
            <div className="label mb-2">App</div>
            <div className="grid grid-cols-5 gap-2">
              {APPS.map((a) => (
                <button type="button" key={a.id} onClick={() => setApp(a.id)} aria-pressed={app === a.id}
                  className={cn("flex flex-col items-center gap-1.5 py-3 min-w-0 rounded-[12px] border text-[13px] tracking-[-0.02em] transition-colors", app === a.id ? "border-brand bg-brandbg text-brand font-semibold" : "border-line text-sub")}>
                  <AppTag app={a.id} size={32} />{a.id === "Promo" ? "Promo" : a.name}
                </button>
              ))}
            </div>
          </div>

          {app === "Promo" && (
            <div>
              <input className={field} value={promo} onChange={(e) => setPromo(e.target.value)} placeholder="Promo app name, e.g. Boost Bet" aria-label="Promo app name" />
              {promos.length > 0 && <div className="flex flex-wrap gap-1.5 mt-2 max-h-[132px] overflow-y-auto">{promos.map((p) => <button type="button" key={p} onClick={() => setPromo(p)} className={cn("h-9 px-3 rounded-[12px] border text-[13px]", promo === p ? "bg-brandbg border-transparent text-brand font-semibold" : "border-line2 text-sub")}>{p}</button>)}</div>}
            </div>
          )}

          {warnings.length > 0 && (
            <div className="flex gap-2 items-start rounded-[12px] bg-downbg text-downink p-3" role="status">
              <Warning size={20} className="shrink-0 mt-0.5" />
              <div className="grid gap-1">{warnings.map((w, i) => <span key={i}>{w}</span>)}{wait !== null && <span>Haven't sent the money yet? You can still cancel.</span>}</div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="min-w-0"><span className="label block mb-2">Date & time</span><input type="datetime-local" className={field} value={when} onChange={(e) => setWhen(e.target.value)} required /></label>
            <label className="min-w-0"><span className="label block mb-2">Note</span><input className={field} value={note} enterKeyHint="done" onChange={(e) => setNote(e.target.value)} placeholder="Optional" /></label>
          </div>
          {editing?.approx && <p className="text-[13px] text-mute -mt-2">From {editing.note || "a monthly total"}. Exact date unknown.</p>}
          {err && <p className="text-down text-[13px]" role="alert">{err}</p>}

          <Button size="lg" className="w-full" disabled={!valid || busy || (paused && wait > 0)}>{saveLabel || (editing ? "Save changes" : warnings.length && wait === 0 ? "Save anyway" : `Save ${type}`)}</Button>
          {editing && <Button type="button" variant="danger" size="lg" className="w-full" onClick={del} disabled={busy}><Trash size={16} />{confirmDel ? `Tap again to delete ${label(editing)} ${money(editing.amount)}` : "Delete entry"}</Button>}
        </div>
      </form>
    </div>
  );
}

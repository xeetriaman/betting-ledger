"use client";
import { useEffect, useState } from "react";
import { useLedger } from "@/lib/ledger";
import { addDays, fmtDay, todayKey } from "@/lib/format";
import { Button, Panel } from "./ui";

const BREAKS = [[1, "1 day"], [7, "1 week"], [30, "30 days"], [90, "90 days"]];

// One number setting with its own Save. An empty optional field turns the goal off.
export function NumberSetting({ label, help, name, prefix, suffix, whole, optional, min = 0, max = 99999999 }) {
  const { settings, saveSettings, notify } = useLedger();
  const saved = settings[name] ?? "";
  const [val, setVal] = useState(String(saved));
  const [err, setErr] = useState("");
  useEffect(() => setVal(String(saved)), [saved]);

  async function save(e) {
    e.preventDefault();
    const n = val.trim() === "" ? null : Math.round(Number(val) * (whole ? 1 : 100)) / (whole ? 1 : 100);
    if (n === null ? !optional : !(n >= min && n <= max)) return setErr(`Enter a number from ${min} to ${max.toLocaleString("en-AU")}.`);
    try { await saveSettings({ [name]: n }); setErr(""); notify(n === null ? `${label} turned off` : `${label} saved`); } catch (e2) { setErr(e2.message); }
  }
  return (
    <form onSubmit={save}>
      <label htmlFor={name} className="font-medium">{label}</label>
      <p className="text-[13px] text-mute mt-0.5 mb-2">{help}</p>
      <div className="flex gap-2">
        <div className="flex flex-1 min-w-0 items-center px-3 border border-line2 rounded-[12px] bg-surface focus-within:border-brand">
          {prefix && <span className="text-mute">{prefix}</span>}
          <input id={name} className="h-11 flex-1 min-w-0 px-1 bg-transparent outline-none text-[16px] placeholder:text-mute" inputMode={whole ? "numeric" : "decimal"} placeholder={optional ? "Off" : ""} value={val} onChange={(e) => { setVal(e.target.value.replace(whole ? /\D/g : /[^0-9.]/g, "")); setErr(""); }} aria-describedby={`${name}-err`} />
          {suffix && <span className="text-mute">{suffix}</span>}
        </div>
        <Button>Save</Button>
      </div>
      <p id={`${name}-err`} aria-live="polite" className="text-down text-[13px] mt-1 empty:hidden">{err}</p>
    </form>
  );
}

function BreakSetting() {
  const { settings, onBreak, saveSettings, notify } = useLedger();
  const [ending, setEnding] = useState(false);
  const set = async (break_until, msg) => { try { await saveSettings({ break_until }); notify(msg); setEnding(false); } catch (e) { notify(e.message); } };
  return (
    <div>
      <div className="font-medium">Take a break</div>
      <p className="text-[13px] text-mute mt-0.5 mb-2">{onBreak ? `Until ${fmtDay(settings.break_until, { weekday: "long", day: "numeric", month: "long" })}.` : "New deposits show a reminder and a 10-second pause until it ends."}</p>
      {onBreak
        ? <Button variant="outline" className="w-full" onClick={() => (ending ? set(null, "Break ended") : setEnding(true))}>{ending ? "Tap again to end your break early" : "End break early"}</Button>
        : <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{BREAKS.map(([n, l]) => <Button key={n} variant="outline" onClick={() => set(addDays(todayKey(), n), `Break started: ${l}`)}>{l}</Button>)}</div>}
      <p className="text-[13px] text-mute mt-2">This is a reminder in your ledger. It can't block betting apps; BetStop can.</p>
    </div>
  );
}

export default function GoalSettings() {
  return (
    <Panel title="Goals and breaks" className="scroll-mt-20">
      <div id="goals" className="grid gap-6 scroll-mt-28">
        <NumberSetting name="weekly_limit" label="Weekly deposit limit" prefix="$" help="Weeks run Monday to Sunday." />
        <NumberSetting name="monthly_loss_cap" label="Monthly loss cap" prefix="$" optional min={1} help="The most you're willing to be down in a month. Leave empty for none." />
        <NumberSetting name="streak_goal" label="Deposit-free goal" suffix="days" whole optional min={1} max={365} help="Days in a row without a deposit. Leave empty for none." />
        <BreakSetting />
      </div>
    </Panel>
  );
}

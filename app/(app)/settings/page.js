"use client";
import { useEffect, useState } from "react";
import { DownloadSimple, ScanSmiley, SignOut, Trash } from "@phosphor-icons/react";
import { supabase } from "@/lib/supabase";
import { useLedger } from "@/lib/ledger";
import { fmtDay, dayKey, toLocalInput } from "@/lib/format";
import { forgetPasskeyHere, friendlyWebAuthnError, passkeySupported, registerPasskey } from "@/lib/passkey";
import { Button, Panel, Segmented } from "@/components/ui";
import GoalSettings from "@/components/GoalSettings";
import { useTheme } from "@/lib/theme";

export default function SettingsPage() {
  const { user, tx, notify } = useLedger();
  const [keys, setKeys] = useState([]);
  const [msg, setMsg] = useState("");
  const [canFace, setCanFace] = useState(false);
  const { theme, setTheme } = useTheme();

  const loadKeys = async () => { const { data } = await supabase.from("passkeys").select("id, device, created_at, last_used_at").order("created_at"); setKeys(data || []); };
  useEffect(() => { loadKeys(); setCanFace(passkeySupported()); }, []);

  async function addKey() { setMsg(""); try { await registerPasskey(); await loadKeys(); notify("Face ID is on for this device"); } catch (e) { setMsg(friendlyWebAuthnError(e)); } }
  async function delKey(id) { await supabase.from("passkeys").delete().eq("id", id); forgetPasskeyHere(); await loadKeys(); notify("Face ID removed"); }

  function exportCsv() {
    const head = "date,time,app,promo_app,type,amount,note";
    const lines = tx.map((t) => { const [d, tm] = toLocalInput(t.occurred_at).split("T"); return [d, tm, t.app, t.promo || "", t.type, Number(t.amount).toFixed(2), (t.note || "").replace(/[",\n]/g, " ")].join(","); });
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([[head, ...lines].join("\n")], { type: "text/csv" })); a.download = `ledger-${dayKey(new Date())}.csv`; a.click();
  }

  return (
    <>
      <h1 className="text-[22px] font-semibold tracking-tight mb-6">Settings</h1>
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
        <Panel title="Appearance">
          <p className="text-[13px] text-sub mb-3">System follows your iPhone's light/dark setting.</p>
          <Segmented value={theme} onChange={setTheme} options={[["light", "Light"], ["dark", "Dark"], ["system", "System"]]} className="w-full grid grid-cols-3 [&>button]:h-11 [&>button]:text-[15px]" />
        </Panel>
        <GoalSettings />

        <Panel title="Face ID">
          <div className="divide-y divide-line">
            {keys.map((k) => (
              <div key={k.id} className="flex items-center gap-3 h-14">
                <ScanSmiley size={22} className="text-brand" />
                <div className="flex-1 text-[13px]">{k.device || "Device"} <span className="block text-mute text-[13px]">Added {fmtDay(dayKey(k.created_at))}{k.last_used_at ? `, used ${fmtDay(dayKey(k.last_used_at))}` : ""}</span></div>
                <Button variant="ghost" size="icon" aria-label="Remove" onClick={() => delKey(k.id)}><Trash size={18} /></Button>
              </div>
            ))}
            {!keys.length && <p className="py-3 text-[13px] text-sub">Not set up. Turn it on to sign in with your face instead of a password.</p>}
          </div>
          <div className="pt-3 border-t border-line">
            {canFace ? <Button variant="outline" className="w-full" onClick={addKey}><ScanSmiley size={16} />Add this device</Button> : <p className="text-[13px] text-mute">This browser doesn't support Face ID sign-in.</p>}
            {msg && <p className="text-down text-[13px] mt-2">{msg}</p>}
          </div>
        </Panel>

        <Panel title="Data">
          <p className="text-[13px] text-sub mb-3">{tx.length} entries. Download them any time as a spreadsheet file.</p>
          <Button variant="outline" className="w-full" onClick={exportCsv}><DownloadSimple size={16} />Download CSV</Button>
        </Panel>

        <Panel title="Account">
          <p className="text-[13px] text-sub mb-3">Signed in as {user.email}</p>
          <Button variant="danger" className="w-full" onClick={() => supabase.auth.signOut()}><SignOut size={16} />Sign out</Button>
        </Panel>
      </div>
      <p className="text-[13px] text-mute mt-10 max-w-[70ch]">Free, confidential support: Gambling Help Online 1800 858 858. BetStop (betstop.gov.au) self-excludes you from every licensed Australian betting app.</p>
    </>
  );
}

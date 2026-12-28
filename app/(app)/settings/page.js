"use client";
import { useEffect, useState } from "react";
import { DownloadSimple, LinkSimple, ScanSmiley, SignOut, Trash } from "@phosphor-icons/react";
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
  const [code, setCode] = useState("");
  const [linkMsg, setLinkMsg] = useState("");

  const loadKeys = async () => { const { data } = await supabase.from("passkeys").select("id, device, created_at, last_used_at").order("created_at"); setKeys(data || []); };
  useEffect(() => { loadKeys(); setCanFace(passkeySupported()); }, []);

  async function addKey() { setMsg(""); try { await registerPasskey(); await loadKeys(); notify("Face ID is on for this device"); } catch (e) { setMsg(friendlyWebAuthnError(e)); } }
  async function delKey(id) { await supabase.from("passkeys").delete().eq("id", id); forgetPasskeyHere(); await loadKeys(); notify("Face ID removed"); }

  // The md_link_* functions live in the matchday-engine repo (db/2026-12-28_ledger_link_and_bets.sql).
  async function getCode() {
    setLinkMsg("");
    const { data, error } = await supabase.rpc("md_link_code");
    if (error) return setLinkMsg("Couldn't get a code. Try again in a moment.");
    setCode(data.match(/.{4}/g).join("-"));
  }
  async function cutLinks() {
    if (!confirm("Disconnect Matchday Engine everywhere?")) return;
    const { error } = await supabase.rpc("md_link_cut");
    if (error) return setLinkMsg("Couldn't disconnect. Try again in a moment.");
    setCode(""); notify("Matchday Engine disconnected");
  }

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

        <div id="matchday" className="scroll-mt-20">
          <Panel title="Matchday Engine">
            <p className="text-[13px] text-sub mb-3">Lets Matchday Engine show your totals beside your bet slips. It can read your deposits, withdrawals and limits, and can't change them.</p>
            {code && <p className="mb-3" role="status"><span className="num block text-[22px] font-semibold tracking-wide select-all">{code}</span><span className="text-[13px] text-mute">Type this in Matchday Engine, My bets, Money. Works once, for ten minutes.</span></p>}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={getCode}><LinkSimple size={16} />{code ? "New code" : "Get a code"}</Button>
              <Button variant="ghost" onClick={cutLinks}>Disconnect</Button>
            </div>
            {linkMsg && <p className="text-down text-[13px] mt-2" role="alert">{linkMsg}</p>}
          </Panel>
        </div>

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

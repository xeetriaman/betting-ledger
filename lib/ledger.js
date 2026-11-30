"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { toast as sonner } from "sonner";
import { supabase } from "./supabase";

const Ctx = createContext(null);
export const useLedger = () => useContext(Ctx);

const byTimeDesc = (a, b) => new Date(b.occurred_at) - new Date(a.occurred_at);

// Supabase returns at most 1,000 rows per request, so read in pages.
async function fetchAll() {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("transactions").select("*").order("occurred_at", { ascending: false }).order("id").range(from, from + 999);
    if (error) return { error };
    rows.push(...data);
    if (data.length < 1000) return { data: rows };
  }
}

export function LedgerProvider({ user, children }) {
  const [tx, setTx] = useState([]);
  const [limit, setLimit] = useState(40);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState(null); // { mode: 'add'|'edit', preset }

  const load = useCallback(async () => {
    const [t, s] = await Promise.all([
      fetchAll(),
      supabase.from("settings").select("weekly_limit").maybeSingle(),
    ]);
    if (t.error) setError("Couldn't load your ledger. Check your connection.");
    else { setTx(t.data); setError(""); }
    if (s.data) setLimit(Number(s.data.weekly_limit));
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const onFocus = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onFocus);
    return () => document.removeEventListener("visibilitychange", onFocus);
  }, [load]);

  const notify = useCallback((msg, undo) => { sonner(msg, undo ? { action: { label: "Undo", onClick: undo } } : undefined); }, []);

  const add = useCallback(async (row) => {
    const { data, error } = await supabase.from("transactions").insert(row).select().single();
    if (error) throw new Error("Couldn't save. Check your connection.");
    setTx((p) => [data, ...p].sort(byTimeDesc));
    return data;
  }, []);

  const update = useCallback(async (id, row) => {
    const { data, error } = await supabase.from("transactions").update(row).eq("id", id).select().single();
    if (error) throw new Error("Couldn't save changes.");
    setTx((p) => p.map((x) => (x.id === id ? data : x)).sort(byTimeDesc));
    return data;
  }, []);

  const remove = useCallback(async (id) => {
    const old = tx.find((x) => x.id === id);
    const { error } = await supabase.from("transactions").delete().eq("id", id);
    if (error) throw new Error("Couldn't delete.");
    setTx((p) => p.filter((x) => x.id !== id));
    return old;
  }, [tx]);

  // Statement imports: rows share an import_id so a whole upload can be undone.
  const addMany = useCallback(async (rows) => {
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await supabase.from("transactions").insert(rows.slice(i, i + 500));
      if (error) { await load(); throw new Error(i ? `Only ${i} of ${rows.length} entries were saved. Check your connection and import again; saved ones will show as already added.` : "Couldn't import. Check your connection."); }
    }
    await load();
  }, [load]);

  const removeImport = useCallback(async (importId) => {
    const { error } = await supabase.from("transactions").delete().eq("import_id", importId);
    if (error) throw new Error("Couldn't undo the import.");
    setTx((p) => p.filter((x) => x.import_id !== importId));
  }, []);

  const saveLimit = useCallback(async (v) => {
    setLimit(v);
    const { error } = await supabase.from("settings").upsert({ user_id: user.id, weekly_limit: v, updated_at: new Date().toISOString() });
    if (error) throw new Error("Couldn't save your limit.");
  }, [user]);

  const value = useMemo(() => ({ user, tx, limit, loading, error, load, add, addMany, update, remove, removeImport, saveLimit, sheet, setSheet, notify }),
    [user, tx, limit, loading, error, load, add, addMany, update, remove, removeImport, saveLimit, sheet, notify]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

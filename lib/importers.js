// Turns statement text (from a PDF or a screenshot) or CSV rows into ledger rows.
// Pure functions only, so every format is covered by lib/importers.test.js.
import { APPS } from "./apps";
import { parts } from "./format";

const SYDNEY = "Australia/Sydney";
const BRISBANE = "Australia/Brisbane"; // AEST all year: bet365 statements and Sportsbet CSVs use it
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const MONEY = /[+-]?\$\s?[\d,]+\.\d{2}/;

// A wall-clock time in Sydney or Brisbane as a UTC ISO string.
export function zonedISO(y, m, d, h = 12, mi = 0, s = 0, tz = SYDNEY) {
  const target = Date.UTC(y, m - 1, d, h, mi, s);
  if (tz === BRISBANE) return new Date(target - 10 * 3600e3).toISOString();
  let t = target - 11 * 3600e3;
  for (let i = 0; i < 2; i++) { const p = parts(t); t += target - Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, s); }
  return new Date(t).toISOString();
}

const toAmount = (s) => Math.abs(parseFloat(String(s).replace(/[^0-9.-]/g, ""))) || 0;
const row = (type, amount, iso, extra = {}) => ({ type, amount: Math.round(amount * 100) / 100, occurred_at: iso, approx: false, note: null, ...extra });

export function detectApp(text) {
  const t = text.toLowerCase();
  if (t.includes("bet365")) return "bet365";
  if (t.includes("sportsbet")) return "Sportsbet";
  if (t.includes("ladbrokes")) return "Ladbrokes";
  if (/\bneds\b/.test(t)) return "Neds";
  return null;
}

// "26/11/2026", "2026-11-26", "26 Nov 2026" (+ optional time) → [y, m, d, h, mi, s] or null.
export function parseDate(text) {
  const s = String(text).trim();
  let m = s.match(/(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return [+m[1], +m[2], +m[3], +(m[4] ?? 12), +(m[5] ?? 0), +(m[6] ?? 0)];
  m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?)?/i);
  if (m) return withMeridiem([+m[3], +m[2], +m[1], +(m[4] ?? 12), +(m[5] ?? 0), +(m[6] ?? 0)], m[4] && m[7]);
  m = s.match(/(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?)?/i);
  if (m && MONTHS[m[2].toLowerCase()]) return withMeridiem([+m[3], MONTHS[m[2].toLowerCase()], +m[1], +(m[4] ?? 12), +(m[5] ?? 0), +(m[6] ?? 0)], m[4] && m[7]);
  return null;
}
function withMeridiem(p, ampm) {
  if (!ampm) return p;
  const pm = ampm.toLowerCase() === "pm";
  p[3] = (p[3] % 12) + (pm ? 12 : 0);
  return p;
}

// --- Text formats (PDF lines or OCR text) ---------------------------------------------------

// bet365 monthly statement: "30/09/2026  Deposit: Deposit Apple Pay  $200.00 ..." with the time on the next line.
function bet365Statement(lines) {
  const out = [];
  lines.forEach((line, i) => {
    const m = line.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(Deposit|Withdrawal):.*?(-?\$[\d,]+\.\d{2})/);
    if (!m) return;
    const t = (line.match(/\b(\d{2}):(\d{2}):(\d{2})\b/) || (lines[i + 1] || "").match(/^(\d{2}):(\d{2}):(\d{2})/) || [0, 12, 0, 0]).slice(1).map(Number);
    out.push(row(m[4].toLowerCase(), toAmount(m[5]), zonedISO(+m[3], +m[2], +m[1], t[0], t[1], t[2], BRISBANE)));
  });
  return out;
}

// Ladbrokes / Neds monthly statement: only monthly totals, so one row per total dated mid-month.
function monthlyTotals(text) {
  const period = text.match(/Statement for the Period\s+(\d{1,2} \w+ \d{4})/i);
  const start = period && parseDate(period[1]);
  if (!start) return [];
  const iso = zonedISO(start[0], start[1], 15);
  const note = "Monthly statement total";
  return [["deposit", /^\s*Deposits\s+(-?\$[\d,]+\.\d{2})/m], ["withdrawal", /^\s*Withdrawals\s+(-?\$[\d,]+\.\d{2})/m]]
    .map(([type, re]) => { const m = text.match(re); return m && toAmount(m[1]) > 0 ? row(type, toAmount(m[1]), iso, { approx: true, note }) : null; })
    .filter(Boolean);
}

// bet365 app "Deposits" screen: "Deposit Amount $108.11 … Reference: D566… 26/11/2026 04:22:57".
function bet365App(text) {
  const out = [];
  const re = /(Deposit|Withdrawal) Amount\s*\$?\s?([\d,]+\.\d{2})([\s\S]*?)(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})/g;
  for (const m of text.matchAll(re)) {
    const ref = m[3].match(/Reference:\s*(\S+)/);
    out.push(row(m[1].toLowerCase(), toAmount(m[2]), zonedISO(+m[6], +m[5], +m[4], +m[7], +m[8], +m[9]), { note: ref ? `Ref ${ref[1]}` : null }));
  }
  return out;
}

// Any list where each entry starts with a date (Ladbrokes/Neds app screens, other bookmakers):
// the text up to the next date is one entry; keep it if it says Deposit/Withdrawal and has an amount.
const DATE_ANY = /\d{1,2}\/\d{1,2}\/\d{4}(?:,?\s+\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm)?)?|\d{1,2}\s+[A-Z][a-z]{2}[a-z]*\s+\d{4}(?:,?\s+\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm)?)?|\d{4}-\d{2}-\d{2}(?:[ T]\d{1,2}:\d{2}(?::\d{2})?)?/gi;
function dateBlocks(text) {
  const hits = [...text.matchAll(DATE_ANY)];
  const out = [];
  hits.forEach((h, i) => {
    const block = text.slice(h.index + h[0].length, i + 1 < hits.length ? hits[i + 1].index : undefined);
    if (/rejected|declined|cancel+ed|failed/i.test(block)) return;
    const kind = block.match(/\b(deposit|withdrawal|withdraw)\b/i);
    const amount = block.match(MONEY);
    const p = parseDate(h[0]);
    if (!kind || !amount || !p || /\b(multi|placed|stake|bet)\b/i.test(block.slice(0, kind.index))) return;
    const value = toAmount(amount[0]);
    if (value > 0) out.push(row(kind[1].toLowerCase().startsWith("dep") ? "deposit" : "withdrawal", value, zonedISO(...p)));
  });
  return out;
}

// Text from a PDF (lines) or a screenshot (OCR) → { format, app, rows }.
export function parseText(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const app = detectApp(text);
  const tries = [
    ["bet365 statement", () => bet365Statement(lines), "bet365"],
    ["bet365 app screen", () => bet365App(text), "bet365"],
    ["Monthly statement totals", () => (/Statement for the Period/i.test(text) ? monthlyTotals(text) : [])],
    ["Transaction list", () => dateBlocks(text)],
  ];
  for (const [format, run, forced] of tries) {
    const rows = run();
    if (rows.length) return { format, app: forced || app, rows };
  }
  return { format: null, app, rows: [] };
}

// --- CSV ------------------------------------------------------------------------------------

const pick = (fields, re) => fields.find((f) => re.test(f));

// CSV rows (objects keyed by header) → { format, app, rows }. Understands Sportsbet's export,
// this app's own export, and any CSV with a date, an amount and a type/description column.
export function parseCsv(records, fields) {
  if (fields.includes("Time (AEST)") && fields.includes("Type") && fields.includes("Amount")) {
    const rows = records.filter((r) => /^(deposit|withdrawal)$/i.test(r.Type)).map((r) => {
      const p = parseDate(r["Time (AEST)"]);
      return p && row(r.Type.toLowerCase(), toAmount(r.Amount), zonedISO(...p, BRISBANE));
    }).filter((r) => r && r.amount > 0);
    return { format: "Sportsbet CSV", app: "Sportsbet", rows };
  }
  const date = pick(fields, /date|time|when/i), amount = pick(fields, /amount|value|total/i), kind = pick(fields, /type|description|details|transaction/i);
  const time = fields.includes("time") && date !== "time" ? "time" : null;
  const appCol = pick(fields, /^app$/i), promoCol = pick(fields, /^promo/i), noteCol = pick(fields, /^note/i);
  if (!date || !amount) return { format: null, app: null, rows: [] };
  const rows = records.map((r) => {
    const p = parseDate(`${r[date]} ${time ? r[time] : ""}`);
    const raw = String(r[amount] ?? "");
    const text = kind ? String(r[kind]) : "";
    const type = /withdraw/i.test(text) ? "withdrawal" : /deposit/i.test(text) ? "deposit" : kind ? null : raw.trim().startsWith("-") ? "withdrawal" : "deposit";
    const value = toAmount(raw);
    if (!p || !type || !value) return null;
    const app = appCol && APPS.some((a) => a.id === r[appCol]) ? r[appCol] : undefined;
    return row(type, value, zonedISO(...p), { ...(app && { app, promo: app === "Promo" ? r[promoCol] || null : null }), note: noteCol ? r[noteCol] || null : null });
  }).filter(Boolean);
  return { format: rows.length ? "CSV" : null, app: null, rows };
}

// --- After parsing ----------------------------------------------------------------------------

// Flags rows already in the ledger (or earlier in this upload) so they're not added twice.
// Same app, type and amount within 61 minutes (statements use AEST, the app AEDT); each existing
// entry can only match once, so two real $10 deposits an hour apart both survive.
export function markDuplicates(rows, existing) {
  const used = new Set();
  return rows.map((r) => {
    const t = Date.parse(r.occurred_at);
    let best = null, gap = Infinity;
    existing.forEach((e, i) => {
      if (used.has(i) || e.app !== r.app || e.type !== r.type || (r.app === "Promo" && (e.promo || "") !== (r.promo || ""))) return;
      if (Math.abs(Number(e.amount) - r.amount) > 0.005) return;
      const g = Math.abs(Date.parse(e.occurred_at) - t);
      const ok = r.approx || e.approx ? e.occurred_at.slice(0, 7) === r.occurred_at.slice(0, 7) : g <= 61 * 60e3;
      if (ok && g < gap) { best = i; gap = g; }
    });
    if (best !== null) used.add(best);
    return { ...r, duplicate: best !== null };
  });
}

const csvCell = (v) => (/[",\n]/.test(String(v ?? "")) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ""));
export function toCsv(rows) {
  const head = ["date", "time", "app", "promo_app", "type", "amount", "note"];
  const lines = rows.map((r) => {
    const p = parts(r.occurred_at), pad = (n) => String(n).padStart(2, "0");
    return [`${p.y}-${pad(p.m)}-${pad(p.d)}`, `${pad(p.h)}:${pad(p.min)}`, r.app, r.promo || "", r.type, r.amount.toFixed(2), r.note || ""].map(csvCell).join(",");
  });
  return [head.join(","), ...lines].join("\n");
}

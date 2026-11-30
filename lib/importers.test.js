import { describe, expect, test } from "vitest";
import Papa from "papaparse";
import { markDuplicates, parseCsv, parseDate, parseText, toCsv, zonedISO } from "./importers";

describe("time zones", () => {
  test("Sydney wall time handles daylight saving", () => {
    expect(zonedISO(2026, 11, 26, 4, 22, 57)).toBe("2026-11-25T17:22:57.000Z"); // AEDT +11
    expect(zonedISO(2026, 9, 25, 6, 54, 30)).toBe("2026-09-24T20:54:30.000Z"); // AEST +10
  });
  test("Brisbane is +10 all year", () => {
    expect(zonedISO(2026, 11, 4, 7, 9, 0, "Australia/Brisbane")).toBe("2026-11-03T21:09:00.000Z");
  });
  test("dates in common formats", () => {
    expect(parseDate("26/11/2026 04:22:57")).toEqual([2026, 11, 26, 4, 22, 57]);
    expect(parseDate("25 Nov 2026, 01:50:32 AEDT")).toEqual([2026, 11, 25, 1, 50, 32]);
    expect(parseDate("2026-11-03 2:30 pm")).toEqual([2026, 11, 3, 2, 30, 0]);
    expect(parseDate("3/11/2026 2:30 pm")).toEqual([2026, 11, 3, 14, 30, 0]);
    expect(parseDate("nonsense")).toBeNull();
  });
});

describe("statements", () => {
  test("bet365 monthly statement keeps deposits and withdrawals, skips stakes", () => {
    const text = [
      "30/09/2026  Stake: Cricket - India v West  $0.00  -$50.00  -$50.00  $100.00",
      "21:15:08  Indies - 2nd ODI (To Win)",
      "30/09/2026  Deposit: Deposit Apple Pay  $200.00  $200.00  $216.50",
      "20:57:30",
      "01/10/2026  Withdrawal: Bank Transfer  -$390.00  $0.00",
      "07:33:05",
    ].join("\n");
    const r = parseText(text);
    expect(r.format).toBe("bet365 statement");
    expect(r.app).toBe("bet365");
    expect(r.rows.map((x) => [x.type, x.amount, x.occurred_at])).toEqual([
      ["deposit", 200, "2026-09-30T10:57:30.000Z"],
      ["withdrawal", 390, "2026-09-30T21:33:05.000Z"],
    ]);
  });

  test("Ladbrokes/Neds monthly statement gives month totals", () => {
    const text = "Monthly Statement for the Period\n01 Sep 2026 to 30 Sep 2026\nDeposits  $50.00  Buy-In and Top Ups  $0.00\nWithdrawals  -$55.00  Payout  $0.00";
    const r = parseText(text);
    expect(r.format).toBe("Monthly statement totals");
    expect(r.app).toBeNull(); // brand isn't printed, the user picks it
    expect(r.rows.map((x) => [x.type, x.amount, x.approx])).toEqual([["deposit", 50, true], ["withdrawal", 55, true]]);
  });
});

describe("screenshots (OCR text)", () => {
  test("bet365 Deposits screen", () => {
    const text = "bet365 X\nDeposits =\nDeposit Amount $108.11\nDeposit Apple Pay\nReference: D5665071978AL\n26/11/2026 04:22:57\nDeposit Amount $23.00\nDeposit Apple Pay\nReference: D5665071364AL\n26/11/2026 04:01:30";
    const r = parseText(text);
    expect(r.format).toBe("bet365 app screen");
    expect(r.rows.map((x) => [x.amount, x.note])).toEqual([[108.11, "Ref D5665071978AL"], [23, "Ref D5665071364AL"]]);
  });

  test("Ladbrokes/Neds transaction list keeps deposits and withdrawals, skips bets and rejected", () => {
    const text = [
      "25 Nov 2026, 01:50:49 AEDT Placed", "Multi @ 185.28 -$10.00", "All Selections Win (20 Legs) $0.00",
      "25 Nov 2026, 01:50:32 AEDT Approved", "Deposit +$10.00", "$10.00",
      "16 Sep 2026, 07:31:44 AEDT Sent", "Withdrawal -$55.00", "$0.00",
      "15 Nov 2026, 02:16:01 AEDT Rejected", "Deposit $0.00", "$0.06",
    ].join("\n");
    const r = parseText(text);
    expect(r.format).toBe("Transaction list");
    expect(r.rows.map((x) => [x.type, x.amount, x.occurred_at])).toEqual([
      ["deposit", 10, "2026-11-24T14:50:32.000Z"],
      ["withdrawal", 55, "2026-09-15T21:31:44.000Z"],
    ]);
  });

  test("text with nothing recognisable gives no rows", () => {
    expect(parseText("hello world").rows).toEqual([]);
  });
});

describe("CSV", () => {
  test("Sportsbet export: deposits and withdrawals only, AEST times", () => {
    const csv = `"Time (AEST)","Type","Summary","Amount","Balance"\n"04/11/2026 07:16","Bet Stake","Multibet (6 folds)",-42,0\n"04/11/2026 07:09","Deposit","Apple Pay\nID 1139746768",42,42\n"22/08/2026 09:51","Withdrawal","Bank Transfer",-48.63,0`;
    const { data, meta } = Papa.parse(csv, { header: true, skipEmptyLines: true });
    const r = parseCsv(data, meta.fields);
    expect(r.app).toBe("Sportsbet");
    expect(r.rows.map((x) => [x.type, x.amount, x.occurred_at])).toEqual([
      ["deposit", 42, "2026-11-03T21:09:00.000Z"],
      ["withdrawal", 48.63, "2026-08-21T23:51:00.000Z"],
    ]);
  });

  test("this app's own export round-trips, including the app column", () => {
    const rows = [{ app: "Promo", promo: "Boost Bet", type: "withdrawal", amount: 623, occurred_at: "2026-09-25T02:00:00.000Z", note: "big, win" }];
    const { data, meta } = Papa.parse(toCsv(rows), { header: true });
    const back = parseCsv(data, meta.fields).rows[0];
    expect([back.app, back.promo, back.type, back.amount, back.occurred_at, back.note]).toEqual(["Promo", "Boost Bet", "withdrawal", 623, "2026-09-25T02:00:00.000Z", "big, win"]);
  });

  test("a CSV without a date or amount column isn't guessed at", () => {
    expect(parseCsv([{ a: 1 }], ["a"]).rows).toEqual([]);
  });
});

describe("duplicates", () => {
  const e = (amount, at, extra = {}) => ({ app: "bet365", type: "deposit", amount, occurred_at: at, ...extra });
  test("statement AEST vs app AEDT is still one deposit", () => {
    const [r] = markDuplicates([e(30, "2026-10-25T01:58:52.000Z")], [e("30.00", "2026-10-25T00:58:52.000Z")]);
    expect(r.duplicate).toBe(true);
  });
  test("two real $10 deposits an hour apart both match once", () => {
    const rows = markDuplicates([e(10, "2026-10-24T13:28:17.000Z"), e(10, "2026-10-24T15:58:48.000Z"), e(10, "2026-10-25T09:00:00.000Z")],
      [e(10, "2026-10-24T13:28:17.000Z"), e(10, "2026-10-24T15:58:48.000Z")]);
    expect(rows.map((r) => r.duplicate)).toEqual([true, true, false]);
  });
  test("month totals match by month; promo apps by name", () => {
    expect(markDuplicates([e(50, "2026-09-15T02:00:00.000Z", { approx: true })], [e(50, "2026-09-20T02:00:00.000Z", { approx: true })])[0].duplicate).toBe(true);
    expect(markDuplicates([e(50, "2026-09-15T02:00:00.000Z", { app: "Promo", promo: "Tab" })], [e(50, "2026-09-15T02:00:00.000Z", { app: "Promo", promo: "Noisy" })])[0].duplicate).toBe(false);
  });
});

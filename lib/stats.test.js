import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { addDays, dayKey, parts, signed, weekKey } from "./format";
import { cumulative, dated, depositFree, monthly, promoSites, thisMonth, thisWeek, totals, weekly } from "./stats";

const dep = (amount, at, extra = {}) => ({ type: "deposit", amount, occurred_at: at, app: "bet365", ...extra });
const wd = (amount, at, extra = {}) => ({ type: "withdrawal", amount, occurred_at: at, app: "bet365", ...extra });

describe("totals", () => {
  test("net is withdrawals minus deposits", () => {
    expect(totals([dep(50, "2026-11-01T01:00:00Z"), dep("20.5", "2026-11-01T02:00:00Z"), wd(30, "2026-11-02T01:00:00Z")]))
      .toEqual({ dep: 70.5, wd: 30, net: -40.5, nDep: 2, nWd: 1 });
  });

  test("blank or bad amounts count as zero instead of breaking the sum", () => {
    expect(totals([dep(null, "2026-11-01T01:00:00Z"), dep("abc", "2026-11-01T01:00:00Z")]).dep).toBe(0);
  });
});

describe("Sydney dates", () => {
  test("a late-night UTC time lands on the next Sydney day", () => {
    // 14:30 UTC on 30 Nov is 01:30 on 1 Dec in Sydney (AEDT, UTC+11).
    expect(dayKey("2026-11-30T14:30:00Z")).toBe("2026-12-01");
  });

  test("weeks start on Monday", () => {
    expect(weekKey("2026-12-06T02:00:00Z")).toBe("2026-11-30"); // Sunday 6 Dec belongs to the week of Mon 30 Nov
    expect(parts("2026-11-30T02:00:00Z").wd).toBe(0);
  });

  test("adding days is safe across the daylight-saving change", () => {
    expect(addDays("2026-04-04", 1)).toBe("2026-04-05");
    expect(addDays("2026-10-03", 2)).toBe("2026-10-05");
  });
});

describe("charts", () => {
  test("cumulative is a running net per day, oldest first, rounded to cents", () => {
    const list = [wd(10.1, "2026-11-02T01:00:00Z"), dep(20.2, "2026-11-01T01:00:00Z"), dep(0.1, "2026-11-01T02:00:00Z")];
    expect(cumulative(list).map((p) => [p.k, p.net])).toEqual([["2026-11-01", -20.3], ["2026-11-02", -10.2]]);
  });

  test("monthly groups by Sydney month", () => {
    const rows = monthly([dep(10, "2026-10-31T14:00:00Z"), wd(4, "2026-10-15T01:00:00Z")]);
    expect(rows).toEqual([
      { k: "2026-10", dep: 0, wd: 4, net: 4 },
      { k: "2026-11", dep: 10, wd: 0, net: -10 },
    ]);
  });

  test("promo sites are grouped by name and sorted by amount deposited", () => {
    const list = [dep(5, "2026-11-01T01:00:00Z", { app: "Promo", promo: "A" }), dep(9, "2026-11-01T01:00:00Z", { app: "Promo", promo: "B" })];
    expect(promoSites(list).map((s) => s.name)).toEqual(["B", "A"]);
  });

  test("summary rows from records are kept out of dated views", () => {
    expect(dated([dep(5, "2026-11-01T01:00:00Z", { source: "records" }), dep(5, "2026-11-01T01:00:00Z")])).toHaveLength(1);
  });

  test("signed money shows a minus for losses and a plus for profit", () => {
    expect(signed(-12.5)).toBe("−$12.50");
    expect(signed(3)).toBe("+$3.00");
    expect(signed(0.001)).toBe("$0.00");
  });
});

describe("weekly limit", () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date("2026-12-02T01:00:00Z") })); // Wednesday 2 Dec in Sydney
  afterEach(() => vi.useRealTimers());

  test("this week counts deposits from Monday only", () => {
    const list = [dep(10, "2026-11-29T01:00:00Z"), dep(15, "2026-11-30T01:00:00Z"), dep(5, "2026-12-01T01:00:00Z"), wd(50, "2026-12-01T02:00:00Z")];
    const week = thisWeek(list);
    expect(week.total).toBe(20);
    expect(week.days[0]).toEqual({ k: "2026-11-30", dep: 15 });
  });

  test("weekly history ends with the current week", () => {
    const weeks = weekly([dep(15, "2026-11-30T01:00:00Z")], 2);
    expect(weeks.map((w) => [w.k, w.dep])).toEqual([["2026-11-23", 0], ["2026-11-30", 15]]);
  });
});

describe("month tracker and deposit-free days", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2027-01-10T02:00:00Z")); }); // 10 Jan, 1pm Sydney
  afterEach(() => vi.useRealTimers());

  test("compares with last month up to the same day, across a new year", () => {
    const m = thisMonth([
      dep(50, "2026-12-31T14:00:00Z"), // 1am on 1 Jan in Sydney
      wd(20, "2027-01-05T02:00:00Z"),
      dep(30, "2026-12-10T02:00:00Z"),
      dep(99, "2026-12-11T02:00:00Z"), // after the 10th, so not compared yet
      dep(500, "2027-01-02T02:00:00Z", { source: "records" }), // undated summary row
    ]);
    expect([m.dep, m.wd, m.net, m.loss, m.prevMonth, m.prevNet, m.prevCount]).toEqual([50, 20, -30, 30, "2026-12", -30, 1]);
  });

  test("a winning month has no loss", () => {
    expect(thisMonth([wd(20, "2027-01-05T02:00:00Z")]).loss).toBe(0);
  });

  test("counts days since the last deposit and the longest gap", () => {
    expect(depositFree([dep(5, "2026-12-01T02:00:00Z"), dep(5, "2026-12-20T02:00:00Z"), dep(5, "2027-01-07T02:00:00Z"), wd(5, "2027-01-09T02:00:00Z")])).toEqual({ current: 3, best: 18 });
    expect(depositFree([dep(5, "2027-01-10T01:00:00Z")])).toEqual({ current: 0, best: 0 });
    expect(depositFree([wd(5, "2027-01-09T02:00:00Z")])).toBeNull();
  });
});

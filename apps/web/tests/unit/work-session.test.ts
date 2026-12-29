import { describe, expect, it } from "vitest";
import type { AdminPrincipal } from "@smartroute/core/domain/entities/admin-user";
import {
  canSuperviseWork,
  formatDecimalHours,
  formatElapsed,
  formatHoursMinutes,
  monthOf,
  monthRange,
  OWNER_WORKER_ID,
  parseHourlyRate,
  parseLocalDateTime,
  parseWorkTask,
  rateFrom,
  sameTask,
  taskLabel,
  totalsByTask,
  sessionPay,
  totalPay,
  sessionDurationMs,
  shiftMonth,
  toLocalDateTimeInput,
  totalsByStore,
  totalsByWorker,
  validateSessionTimes,
  workerIdOf,
  type WorkSession,
} from "@smartroute/core/domain/entities/work-session";

const H = 3_600_000;

const session = (over: Partial<WorkSession>): WorkSession => ({
  id: "s",
  workerId: "u1",
  workerName: "דני",
  storeId: "a",
  storeName: "סניף א",
  startedAt: "2026-12-10 08:00:00",
  endedAt: "2026-12-10 10:00:00",
  hourlyRate: null,
  taskKind: "mapping",
  taskNote: null,
  editedByName: null,
  editedAt: null,
  ...over,
});

const mapper: AdminPrincipal = {
  kind: "user",
  id: "u1",
  username: "dani",
  displayName: "דני",
  permissions: { sections: [], storeIds: ["a"] },
};

describe("work sessions", () => {
  it("measures closed sessions and counts open ones up to now", () => {
    expect(sessionDurationMs(session({}), 0)).toBe(2 * H);
    const now = Date.parse("2026-12-10T08:30:00Z");
    expect(sessionDurationMs(session({ endedAt: null }), now)).toBe(0.5 * H);
  });

  it("totals per worker and per branch, longest first", () => {
    const sessions = [
      session({ id: "1" }),
      session({ id: "2", workerId: "u2", workerName: "רוני", storeId: null, storeName: null, endedAt: "2026-12-10 13:00:00" }),
      session({ id: "3", startedAt: "2026-12-11 08:00:00", endedAt: "2026-12-11 08:30:00" }),
    ];
    expect(totalsByWorker(sessions, 0).map((t) => [t.key, t.totalMs, t.sessionCount])).toEqual([
      ["u2", 5 * H, 1],
      ["u1", 2.5 * H, 2],
    ]);
    const byStore = totalsByStore(sessions, 0);
    expect(byStore.map((t) => t.key)).toEqual(["", "a"]);
    expect(byStore[0].name).toBe("כללי (ללא סניף)");
  });

  it("formats hours", () => {
    expect(formatHoursMinutes(2.5 * H + 59_000)).toBe("2:30");
    expect(formatDecimalHours(2.5 * H)).toBe("2.50");
    expect(formatElapsed(H + 62_000)).toBe("01:01:02");
  });

  it("cuts months at Israel midnight, in winter and summer time", () => {
    // Winter: UTC+2.
    expect(new Date(monthRange("2026-12")!.fromMs).toISOString()).toBe("2026-11-30T22:00:00.000Z");
    expect(new Date(monthRange("2026-12")!.toMs).toISOString()).toBe("2026-12-31T22:00:00.000Z");
    // Summer: UTC+3.
    expect(new Date(monthRange("2026-07")!.fromMs).toISOString()).toBe("2026-06-30T21:00:00.000Z");
    expect(monthRange("2026-13")).toBeNull();
    expect(monthRange("bad")).toBeNull();
  });

  it("puts a late-night shift in the Israel month, not the UTC one", () => {
    expect(monthOf(Date.parse("2026-11-30T22:30:00Z"))).toBe("2026-12");
    expect(monthOf(Date.parse("2026-11-30T21:30:00Z"))).toBe("2026-11");
  });

  it("shifts months across years", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
  });

  it("reads datetime-local input as Israel time and round-trips it", () => {
    const ms = parseLocalDateTime("2026-12-26T09:30")!;
    expect(new Date(ms).toISOString()).toBe("2026-12-26T07:30:00.000Z");
    expect(toLocalDateTimeInput(ms)).toBe("2026-12-26T09:30");
    const summer = parseLocalDateTime("2026-07-01T09:30")!;
    expect(new Date(summer).toISOString()).toBe("2026-07-01T06:30:00.000Z");
    expect(parseLocalDateTime("")).toBeNull();
  });

  it("validates hand-entered times", () => {
    const now = Date.parse("2026-12-26T12:00:00Z");
    expect(validateSessionTimes(now - 2 * H, now - H, now)).toBeNull();
    expect(validateSessionTimes(now - H, null, now)).toBeNull();
    expect(validateSessionTimes(now - H, now - 2 * H, now)).toMatch(/אחרי/);
    expect(validateSessionTimes(now + H, null, now)).toMatch(/בעתיד/);
    expect(validateSessionTimes(now - 30 * H, now - H, now)).toMatch(/24/);
  });

  it("knows who the worker is and who supervises", () => {
    expect(workerIdOf({ kind: "owner" })).toBe(OWNER_WORKER_ID);
    expect(workerIdOf(mapper)).toBe("u1");
    expect(canSuperviseWork({ kind: "owner" })).toBe(true);
    expect(canSuperviseWork(mapper)).toBe(false);
    expect(canSuperviseWork({ ...mapper, permissions: { sections: ["staff"], storeIds: [] } })).toBe(true);
  });

  it("pays by the session's own rate, else the worker's current one", () => {
    const rateOf = rateFrom(new Map([["u1", 50], ["u2", null]]));
    expect(sessionPay(session({}), 0, rateOf)).toBe(100); // 2h at the current 50
    expect(sessionPay(session({ hourlyRate: 40 }), 0, rateOf)).toBe(80); // kept snapshot wins
    expect(sessionPay(session({ workerId: "u2" }), 0, rateOf)).toBeNull();
    expect(totalPay([session({}), session({ id: "2", workerId: "u2" })], 0, rateOf)).toEqual({ pay: 100, unpricedMs: 2 * H });
    expect(totalPay([session({ workerId: "u2" })], 0, rateOf).pay).toBeNull();
    const [byWorker] = totalsByWorker([session({}), session({ id: "2", hourlyRate: 60 })], 0, rateOf);
    expect(byWorker.pay).toBe(220);
  });

  it("parses an hourly rate", () => {
    expect(parseHourlyRate("")).toEqual({ rate: null });
    expect(parseHourlyRate(" 45,5 ")).toEqual({ rate: 45.5 });
    expect(parseHourlyRate("-3")).toHaveProperty("error");
    expect(parseHourlyRate("abc")).toHaveProperty("error");
  });
});

describe("work tasks", () => {
  it("requires a task, and a description for \"other\"", () => {
    expect(parseWorkTask("", "")).toEqual({ error: "יש לבחור משימה" });
    expect(parseWorkTask("nonsense", "")).toEqual({ error: "יש לבחור משימה" });
    expect(parseWorkTask("mapping", "ignored")).toEqual({ taskKind: "mapping", taskNote: null });
    expect(parseWorkTask("other", "   ")).toEqual({ error: "יש לכתוב מה המשימה" });
    expect(parseWorkTask("other", "  צילום   מדפים ")).toEqual({ taskKind: "other", taskNote: "צילום מדפים" });
    expect(parseWorkTask("other", "א".repeat(81))).toHaveProperty("error");
  });

  it("labels tasks, with sessions from before tasks as ללא משימה", () => {
    expect(taskLabel({ taskKind: "map_prep", taskNote: null })).toBe("הכנת מפה");
    expect(taskLabel({ taskKind: "other", taskNote: "צילום מדפים" })).toBe("צילום מדפים");
    expect(taskLabel({ taskKind: null, taskNote: null })).toBe("ללא משימה");
  });

  it("compares tasks, other ones by their text", () => {
    expect(sameTask({ taskKind: "mapping", taskNote: null }, { taskKind: "mapping", taskNote: null })).toBe(true);
    expect(sameTask({ taskKind: null, taskNote: null }, { taskKind: "mapping", taskNote: null })).toBe(false);
    expect(sameTask({ taskKind: "other", taskNote: "א" }, { taskKind: "other", taskNote: "ב" })).toBe(false);
  });

  it("totals and averages per task, keeping untasked sessions out of averages", () => {
    const sessions = [
      session({ id: "1" }), // mapping, 2h
      session({ id: "2", startedAt: "2026-12-11 08:00:00", endedAt: "2026-12-11 12:00:00" }), // mapping, 4h
      session({ id: "3", taskKind: "other", taskNote: "צילום", endedAt: "2026-12-10 09:00:00" }), // 1h
      session({ id: "4", taskKind: "other", taskNote: "צילום", endedAt: "2026-12-10 08:30:00" }), // 0.5h, same text
      session({ id: "5", taskKind: null, endedAt: "2026-12-10 18:00:00" }), // no task, 10h
    ];
    const byTask = totalsByTask(sessions, 0);
    expect(byTask.map((t) => [t.name, t.totalMs, t.sessionCount, t.averageMs])).toEqual([
      ["ללא משימה", 10 * H, 1, null],
      ["מיפוי סניף", 6 * H, 2, 3 * H],
      ["צילום", 1.5 * H, 2, 0.75 * H],
    ]);
  });
});

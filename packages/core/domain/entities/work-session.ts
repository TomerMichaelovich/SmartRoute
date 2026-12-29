import { hasSection, type AdminPrincipal } from "./admin-user";

/**
 * Work-time tracking for the admin panel ("punch clock"): a login clocks in
 * before working and out after, so mapping time can be measured per branch
 * and outside mappers can be paid by the hour.
 *
 * Pure, so pages, actions and tests share one definition.
 */

/** The owner login (ADMIN_PASSWORD) has no admin_users row; its sessions use this worker id. */
export const OWNER_WORKER_ID = "owner";
export const OWNER_WORKER_NAME = "בעלים";

/** Admin reads in Israel time regardless of where the server runs (Vercel is UTC). */
export const WORK_TIME_ZONE = "Asia/Jerusalem";

/** A session still open after this long most likely means a forgotten clock-out. */
export const LONG_SESSION_MS = 10 * 60 * 60 * 1000;

export interface WorkSession {
  id: string;
  /** An admin_users id, or OWNER_WORKER_ID. */
  workerId: string;
  /** The worker's name when the session started - kept after the login is deleted. */
  workerName: string;
  /** The branch worked on, or null for general work. */
  storeId: string | null;
  storeName: string | null;
  startedAt: string;
  /** Null while the worker is clocked in. */
  endedAt: string | null;
  /** The worker's hourly rate (₪) when logged; null = fall back to their current rate. */
  hourlyRate: number | null;
  /** What was worked on; null on sessions logged before tasks existed. */
  taskKind: WorkTaskKind | null;
  /** The free-text task, for taskKind "other" only. */
  taskNote: string | null;
  /** Who last corrected the times by hand, if anyone. */
  editedByName: string | null;
  editedAt: string | null;
}

// --- Tasks ----------------------------------------------------------------
// Each session records the task worked on, so the hours page can tell how long
// a kind of work takes. Switching task mid-shift ends the session and starts a
// new one, so every session has exactly one task.

export const WORK_TASK_KINDS = ["mapping", "map_prep", "other"] as const;
export type WorkTaskKind = (typeof WORK_TASK_KINDS)[number];

export const WORK_TASK_LABELS: Record<WorkTaskKind, string> = {
  mapping: "מיפוי סניף",
  map_prep: "הכנת מפה",
  other: "אחר",
};

export const NO_TASK_LABEL = "ללא משימה";
export const TASK_NOTE_MAX_LENGTH = 80;

export const isWorkTaskKind = (value: unknown): value is WorkTaskKind =>
  typeof value === "string" && (WORK_TASK_KINDS as readonly string[]).includes(value);

export interface WorkTask {
  taskKind: WorkTaskKind;
  taskNote: string | null;
}

/** The task picked in a form. "other" needs a description; the others drop any note. */
export function parseWorkTask(kind: string, note: string): WorkTask | { error: string } {
  if (!isWorkTaskKind(kind)) return { error: "יש לבחור משימה" };
  if (kind !== "other") return { taskKind: kind, taskNote: null };
  const text = note.trim().replace(/\s+/g, " ");
  if (!text) return { error: "יש לכתוב מה המשימה" };
  if (text.length > TASK_NOTE_MAX_LENGTH) return { error: `תיאור המשימה: עד ${TASK_NOTE_MAX_LENGTH} תווים` };
  return { taskKind: kind, taskNote: text };
}

/** "מיפוי סניף", the free text of an "other" task, or "ללא משימה". */
export function taskLabel(task: { taskKind: WorkTaskKind | null; taskNote: string | null }): string {
  if (!task.taskKind) return NO_TASK_LABEL;
  if (task.taskKind === "other") return task.taskNote || WORK_TASK_LABELS.other;
  return WORK_TASK_LABELS[task.taskKind];
}

export const sameTask = (a: { taskKind: WorkTaskKind | null; taskNote: string | null }, b: WorkTask): boolean =>
  a.taskKind === b.taskKind && (a.taskKind !== "other" || (a.taskNote ?? "") === (b.taskNote ?? ""));

export const workerIdOf = (principal: AdminPrincipal): string =>
  principal.kind === "owner" ? OWNER_WORKER_ID : principal.id;

export const workerNameOf = (principal: AdminPrincipal): string =>
  principal.kind === "owner" ? OWNER_WORKER_NAME : principal.displayName;

/** Who sees and corrects everyone's hours: whoever manages admin users (and the owner). */
export const canSuperviseWork = (principal: AdminPrincipal): boolean => hasSection(principal, "staff");

/** "2026-12-26 10:00:00" (stored UTC, no zone) or ISO -> epoch ms. */
export function toEpochMs(timestamp: string): number {
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(timestamp);
  return Date.parse(hasZone ? timestamp : `${timestamp.replace(" ", "T")}Z`);
}

/** Length of a session; an open one counts up to `nowMs`. */
export function sessionDurationMs(session: Pick<WorkSession, "startedAt" | "endedAt">, nowMs: number): number {
  const end = session.endedAt ? toEpochMs(session.endedAt) : nowMs;
  return Math.max(0, end - toEpochMs(session.startedAt));
}

export const totalDurationMs = (sessions: WorkSession[], nowMs: number): number =>
  sessions.reduce((sum, s) => sum + sessionDurationMs(s, nowMs), 0);

/** A session's rate: its own snapshot, else the worker's current one; null = unpaid by the hour. */
export type RateOf = (session: WorkSession) => number | null;

/** The rate a session was logged at, falling back to the worker's current rate. */
export const rateFrom =
  (currentRateByWorker: ReadonlyMap<string, number | null>): RateOf =>
  (session) =>
    session.hourlyRate ?? currentRateByWorker.get(session.workerId) ?? null;

/** What a session costs (₪), or null when it has no rate. */
export function sessionPay(session: WorkSession, nowMs: number, rateOf: RateOf): number | null {
  const rate = rateOf(session);
  return rate === null ? null : (sessionDurationMs(session, nowMs) / 3_600_000) * rate;
}

export interface PayTotal {
  /** Sum over the sessions that have a rate; null when none has. */
  pay: number | null;
  /** Time in sessions without a rate - left out of `pay`. */
  unpricedMs: number;
}

export function totalPay(sessions: WorkSession[], nowMs: number, rateOf: RateOf): PayTotal {
  let pay: number | null = null;
  let unpricedMs = 0;
  for (const session of sessions) {
    const p = sessionPay(session, nowMs, rateOf);
    if (p === null) unpricedMs += sessionDurationMs(session, nowMs);
    else pay = (pay ?? 0) + p;
  }
  return { pay, unpricedMs };
}

export interface WorkTotal extends PayTotal {
  key: string;
  name: string;
  totalMs: number;
  sessionCount: number;
}

const noRate: RateOf = () => null;

function totalsBy(
  sessions: WorkSession[],
  nowMs: number,
  rateOf: RateOf,
  keyOf: (s: WorkSession) => { key: string; name: string },
): WorkTotal[] {
  const groups = new Map<string, { key: string; name: string; sessions: WorkSession[] }>();
  for (const session of sessions) {
    const { key, name } = keyOf(session);
    const group = groups.get(key) ?? { key, name, sessions: [] };
    group.sessions.push(session);
    groups.set(key, group);
  }
  return [...groups.values()]
    .map(({ key, name, sessions: group }) => ({
      key,
      name,
      totalMs: totalDurationMs(group, nowMs),
      sessionCount: group.length,
      ...totalPay(group, nowMs, rateOf),
    }))
    .sort((a, b) => b.totalMs - a.totalMs);
}

/** Per worker, longest first. The name is the most recent session's. */
export const totalsByWorker = (sessions: WorkSession[], nowMs: number, rateOf: RateOf = noRate): WorkTotal[] =>
  totalsBy(sessions, nowMs, rateOf, (s) => ({ key: s.workerId, name: s.workerName }));

/** Per branch, longest first; general work (no branch) is keyed "". */
export const totalsByStore = (sessions: WorkSession[], nowMs: number, rateOf: RateOf = noRate): WorkTotal[] =>
  totalsBy(sessions, nowMs, rateOf, (s) => ({ key: s.storeId ?? "", name: s.storeName ?? "כללי (ללא סניף)" }));

export interface TaskTotal extends WorkTotal {
  /** Mean session length; null for sessions with no task (kept out of averages). */
  averageMs: number | null;
}

/**
 * Per task, longest first. "Other" tasks group by their text (case and spacing
 * ignored), so a recurring one gets its own row; sessions with no task share
 * one row keyed "" and have no average.
 */
export const totalsByTask = (sessions: WorkSession[], nowMs: number, rateOf: RateOf = noRate): TaskTotal[] =>
  totalsBy(sessions, nowMs, rateOf, (s) => ({
    key: !s.taskKind ? "" : s.taskKind === "other" ? `other:${(s.taskNote ?? "").toLowerCase()}` : s.taskKind,
    name: taskLabel(s),
  })).map((t) => ({ ...t, averageMs: t.key === "" ? null : t.totalMs / t.sessionCount }));

const shekelFormat = new Intl.NumberFormat("he-IL", { style: "currency", currency: "ILS", maximumFractionDigits: 2 });

/** "‏1,234.50 ₪" */
export const formatShekels = (amount: number): string => shekelFormat.format(Math.round(amount * 100) / 100);

/** An hourly rate typed in a form: "" = none; null result + error for anything else invalid. */
export function parseHourlyRate(raw: string): { rate: number | null } | { error: string } {
  const trimmed = raw.trim().replace(",", ".");
  if (!trimmed) return { rate: null };
  const rate = Number(trimmed);
  if (!Number.isFinite(rate) || rate < 0) return { error: "עלות שעה: מספר חיובי בשקלים" };
  if (rate > 10_000) return { error: "עלות שעה: עד 10,000 ₪" };
  return { rate: Math.round(rate * 100) / 100 };
}

/** "3:07" - hours and minutes, for a clock-like read. */
export function formatHoursMinutes(ms: number): string {
  const totalMinutes = Math.floor(ms / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}:${String(minutes).padStart(2, "0")}`;
}

/** "3.12" - decimal hours, for paying by the hour. */
export const formatDecimalHours = (ms: number): string => (ms / 3_600_000).toFixed(2);

/** "01:02:03" - the running clock. */
export function formatElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

// --- Israel wall-clock time <-> UTC ---------------------------------------

interface WallClock {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
}

function wallClockAt(epochMs: number, timeZone: string): WallClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(epochMs);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") };
}

/** The UTC instant at which the clock in `timeZone` shows this wall time. */
export function zonedWallTimeToEpochMs(wall: WallClock, timeZone: string = WORK_TIME_ZONE): number {
  const asUtc = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute);
  // The zone's offset at a nearby instant, then corrected once for a DST switch in between.
  let guess = asUtc;
  for (let i = 0; i < 2; i++) {
    const seen = wallClockAt(guess, timeZone);
    const seenAsUtc = Date.UTC(seen.year, seen.month - 1, seen.day, seen.hour, seen.minute);
    guess += asUtc - seenAsUtc;
  }
  return guess;
}

/** "2026-12" -> the month's [from, to) in UTC epoch ms, by Israel time. Null when malformed. */
export function monthRange(month: string, timeZone: string = WORK_TIME_ZONE): { fromMs: number; toMs: number } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return null;
  const year = Number(match[1]);
  const m = Number(match[2]);
  if (m < 1 || m > 12) return null;
  const next = m === 12 ? { year: year + 1, month: 1 } : { year, month: m + 1 };
  return {
    fromMs: zonedWallTimeToEpochMs({ year, month: m, day: 1, hour: 0, minute: 0 }, timeZone),
    toMs: zonedWallTimeToEpochMs({ ...next, day: 1, hour: 0, minute: 0 }, timeZone),
  };
}

/** The month ("2026-12") an instant falls in, by Israel time. */
export function monthOf(epochMs: number, timeZone: string = WORK_TIME_ZONE): string {
  const wall = wallClockAt(epochMs, timeZone);
  return `${wall.year}-${String(wall.month).padStart(2, "0")}`;
}

/** "2026-12" + delta months -> "2027-01". */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const index = y * 12 + (m - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** An `<input type="datetime-local">` value ("2026-12-26T09:30"), read as Israel time. Null when malformed. */
export function parseLocalDateTime(value: string, timeZone: string = WORK_TIME_ZONE): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  return zonedWallTimeToEpochMs({ year, month, day, hour, minute }, timeZone);
}

/** Epoch ms -> an `<input type="datetime-local">` value in Israel time. */
export function toLocalDateTimeInput(epochMs: number, timeZone: string = WORK_TIME_ZONE): string {
  const w = wallClockAt(epochMs, timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${w.year}-${pad(w.month)}-${pad(w.day)}T${pad(w.hour)}:${pad(w.minute)}`;
}

/** Checks hand-entered times; returns an error message in Hebrew, or null when fine. */
export function validateSessionTimes(startMs: number, endMs: number | null, nowMs: number): string | null {
  if (startMs > nowMs + 60_000) return "שעת ההתחלה בעתיד";
  if (endMs === null) return null;
  if (endMs <= startMs) return "שעת הסיום חייבת להיות אחרי שעת ההתחלה";
  if (endMs > nowMs + 60_000) return "שעת הסיום בעתיד";
  if (endMs - startMs > 24 * 60 * 60 * 1000) return "משמרת לא יכולה להיות ארוכה מ-24 שעות";
  return null;
}

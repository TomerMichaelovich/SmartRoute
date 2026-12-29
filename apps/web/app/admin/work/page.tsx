import Link from "next/link";
import {
  canSuperviseWork,
  formatDecimalHours,
  formatShekels,
  formatHoursMinutes,
  LONG_SESSION_MS,
  monthOf,
  monthRange,
  OWNER_WORKER_ID,
  OWNER_WORKER_NAME,
  rateFrom,
  sessionPay,
  sessionDurationMs,
  shiftMonth,
  toEpochMs,
  toLocalDateTimeInput,
  totalDurationMs,
  taskLabel,
  totalPay,
  totalsByStore,
  totalsByTask,
  totalsByWorker,
  workerIdOf,
  WORK_TIME_ZONE,
  type RateOf,
  type TaskTotal,
  type WorkSession,
  type WorkTotal,
} from "@smartroute/core/domain/entities/work-session";
import { adminUserRepository, storeRepository, workSessionRepository } from "@/src/infrastructure/container";
import { addWorkSession, deleteWorkSession, updateWorkSession } from "@/src/presentation/actions/admin-work-actions";
import { requireAdminPage } from "@/src/presentation/auth/admin";
import { AddWorkSessionForm, EditWorkSessionForm } from "@/src/presentation/components/admin/WorkSessionForms";
import { StatTile } from "@/src/presentation/components/summary/StatTile";

const dayFormat = new Intl.DateTimeFormat("he-IL", { weekday: "short", day: "numeric", month: "short", timeZone: WORK_TIME_ZONE });
const timeFormat = new Intl.DateTimeFormat("he-IL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: WORK_TIME_ZONE });
const dateKeyFormat = new Intl.DateTimeFormat("en-CA", { timeZone: WORK_TIME_ZONE });
const monthFormat = new Intl.DateTimeFormat("he-IL", { month: "long", year: "numeric", timeZone: WORK_TIME_ZONE });

const hours = (ms: number) => (
  <span>
    {formatHoursMinutes(ms)} <span className="text-xs font-normal text-neutral-500">({formatDecimalHours(ms)} ש׳)</span>
  </span>
);

function TotalsTable({
  title,
  totals,
  hrefOf,
  payLabel = "שכר",
}: {
  title: string;
  totals: WorkTotal[];
  hrefOf?: (t: WorkTotal) => string;
  payLabel?: string;
}) {
  if (totals.length === 0) return null;
  const showPay = totals.some((t) => t.pay !== null);
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-neutral-200 bg-white p-4">
      <h2 className="text-base font-semibold text-neutral-900">{title}</h2>
      <table className="w-full text-sm">
        {showPay && (
          <thead>
            <tr className="text-xs text-neutral-500">
              <th />
              <th />
              <th className="pb-1 text-left font-normal">שעות</th>
              <th className="pb-1 pr-3 text-left font-normal">{payLabel}</th>
            </tr>
          </thead>
        )}
        <tbody>
          {totals.map((t) => (
            <tr key={t.key} className="border-t border-neutral-100 first:border-0">
              <td className="py-1.5">
                {hrefOf ? (
                  <Link href={hrefOf(t)} className="text-cyan-700 hover:underline">
                    {t.name}
                  </Link>
                ) : (
                  t.name
                )}
              </td>
              <td className="py-1.5 text-xs text-neutral-500">{t.sessionCount} משמרות</td>
              <td className="py-1.5 text-left font-semibold">{hours(t.totalMs)}</td>
              {showPay && (
                <td className="py-1.5 pr-3 text-left font-semibold text-emerald-700">
                  {t.pay === null ? <span className="text-xs font-normal text-neutral-400">—</span> : formatShekels(t.pay)}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** Hours per task, with how long a task takes on average - the point of tagging sessions. */
function TaskTotalsTable({ title, totals }: { title: string; totals: TaskTotal[] }) {
  // Nothing to compare until some session has a task.
  if (!totals.some((t) => t.averageMs !== null)) return null;
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-neutral-200 bg-white p-4">
      <h2 className="text-base font-semibold text-neutral-900">{title}</h2>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-neutral-500">
            <th />
            <th className="pb-1 text-right font-normal">פעמים</th>
            <th className="pb-1 text-left font-normal">שעות</th>
            <th className="pb-1 pr-3 text-left font-normal">ממוצע לפעם</th>
          </tr>
        </thead>
        <tbody>
          {totals.map((t) => (
            <tr key={t.key} className="border-t border-neutral-100 first:border-0">
              <td className={`py-1.5 ${t.averageMs === null ? "text-neutral-500" : ""}`}>{t.name}</td>
              <td className="py-1.5 text-xs text-neutral-500">{t.sessionCount}</td>
              <td className="py-1.5 text-left font-semibold">{hours(t.totalMs)}</td>
              <td className="py-1.5 pr-3 text-left font-semibold">
                {t.averageMs === null ? <span className="text-xs font-normal text-neutral-400">—</span> : formatHoursMinutes(t.averageMs)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-neutral-500">
        &quot;פעם&quot; היא קטע עבודה אחד על המשימה, מהתחלה או החלפה ועד סיום או החלפה. משמרות מלפני שנוספו משימות מופיעות כ&quot;ללא משימה&quot; ולא נכנסות לממוצע.
      </p>
    </section>
  );
}

export default async function AdminWorkPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; worker?: string }>;
}) {
  const principal = await requireAdminPage();
  const supervisor = canSuperviseWork(principal);
  const params = await searchParams;
  const nowMs = new Date().getTime();

  const month = params.month && monthRange(params.month) ? params.month : monthOf(nowMs);
  const range = monthRange(month)!;
  // A regular login only ever sees its own hours, whatever the URL says.
  const workerFilter = supervisor ? params.worker || undefined : workerIdOf(principal);

  const [sessions, stores, adminUsers, openSessions, allSessions, self] = await Promise.all([
    workSessionRepository.find({
      workerId: workerFilter,
      from: new Date(range.fromMs).toISOString(),
      to: new Date(range.toMs).toISOString(),
    }),
    storeRepository.findAll(),
    supervisor ? adminUserRepository.findAll() : Promise.resolve([]),
    supervisor && !workerFilter ? workSessionRepository.findAllOpen() : Promise.resolve([]),
    // All-time per-branch totals answer "how long does mapping a branch take".
    supervisor ? workSessionRepository.find({ workerId: workerFilter }) : Promise.resolve([]),
    // A worker sees their own pay, at their own rate.
    !supervisor && principal.kind === "user" ? adminUserRepository.findById(principal.id) : Promise.resolve(null),
  ]);
  // Sessions logged before a rate was set fall back to the worker's current rate.
  const currentRates = new Map<string, number | null>(adminUsers.map((u) => [u.id, u.hourlyRate]));
  if (self) currentRates.set(self.id, self.hourlyRate);
  const rateOf = rateFrom(currentRates);
  const storeOptions = stores.map((s) => ({ id: s.id, name: s.name }));

  // Admin users, the owner, and anyone who worked this month but has since been deleted.
  const workers = new Map<string, string>([[OWNER_WORKER_ID, OWNER_WORKER_NAME]]);
  for (const u of adminUsers) workers.set(u.id, u.displayName);
  for (const s of [...sessions, ...allSessions]) if (!workers.has(s.workerId)) workers.set(s.workerId, `${s.workerName} (נמחק)`);
  const workerOptions = [...workers].map(([id, name]) => ({ id, name }));
  const selectedWorkerName = workerFilter ? (workers.get(workerFilter) ?? sessions[0]?.workerName) : undefined;

  const total = totalDurationMs(sessions, nowMs);
  const pay = totalPay(sessions, nowMs, rateOf);
  const workDays = new Set(sessions.map((s) => dateKeyFormat.format(toEpochMs(s.startedAt)))).size;
  const monthLabel = monthFormat.format(range.fromMs + 15 * 24 * 3_600_000);
  const hrefFor = (next: { month?: string; worker?: string }) => {
    const q = new URLSearchParams();
    const m = next.month ?? month;
    const w = "worker" in next ? next.worker : workerFilter;
    if (m !== monthOf(nowMs)) q.set("month", m);
    if (supervisor && w) q.set("worker", w);
    const qs = q.toString();
    return qs ? `/admin/work?${qs}` : "/admin/work";
  };
  const showWorker = supervisor && !workerFilter;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-lg font-semibold text-neutral-900">
          שעות עבודה{selectedWorkerName ? ` · ${selectedWorkerName}` : supervisor ? " · כל העובדים" : ""}
        </h1>
        <p className="mt-1 text-xs text-neutral-500">
          השעון מתחיל ב&quot;התחל עבודה&quot; ונעצר רק ב&quot;סיים עבודה&quot; - סגירת הדפדפן לא עוצרת אותו.
          {!supervisor && " טעות בשעות? פנו למנהל המערכת לתיקון."}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-3">
        <div className="flex items-center gap-3">
          <Link href={hrefFor({ month: shiftMonth(month, -1) })} className="rounded-lg px-2 py-1 text-cyan-700 hover:bg-cyan-50">
            → הקודם
          </Link>
          <span className="font-semibold text-neutral-900">{monthLabel}</span>
          {month < monthOf(nowMs) && (
            <Link href={hrefFor({ month: shiftMonth(month, 1) })} className="rounded-lg px-2 py-1 text-cyan-700 hover:bg-cyan-50">
              הבא ←
            </Link>
          )}
        </div>
        {supervisor && (
          <form method="get" className="flex items-center gap-2">
            {month !== monthOf(nowMs) && <input type="hidden" name="month" value={month} />}
            <select name="worker" defaultValue={workerFilter ?? ""} className="rounded-lg border border-neutral-300 p-1.5 text-sm">
              <option value="">כל העובדים</option>
              {workerOptions.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
            <button type="submit" className="rounded-lg bg-cyan-600 px-3 py-1.5 text-sm font-semibold text-white">
              הצג
            </button>
          </form>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="w-44">
          <StatTile label={`סה״כ שעות · ${formatDecimalHours(total)} שעות`} value={formatHoursMinutes(total)} />
        </div>
        <div className="w-32">
          <StatTile label="משמרות" value={sessions.length} />
        </div>
        <div className="w-32">
          <StatTile label="ימי עבודה" value={workDays} />
        </div>
        {pay.pay !== null && (
          <div className="w-44">
            <StatTile label={supervisor && !workerFilter ? "עלות שכר החודש" : "שכר החודש"} value={formatShekels(pay.pay)} />
          </div>
        )}
      </div>
      {pay.pay !== null && pay.unpricedMs > 0 && (
        <p className="-mt-3 text-xs text-amber-700">
          {formatHoursMinutes(pay.unpricedMs)} שעות לא נכללו בשכר: לעובד לא הוגדרה עלות שעה.
        </p>
      )}
      {pay.pay === null && sessions.length > 0 && supervisor && (
        <p className="-mt-3 text-xs text-neutral-500">
          כדי לראות שכר, הגדירו עלות שעת עבודה בעמוד של העובד (משתמשי ניהול).
        </p>
      )}

      {openSessions.length > 0 && (
        <section className="flex flex-col gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <h2 className="text-base font-semibold text-emerald-900">עכשיו בעבודה</h2>
          {openSessions.map((s) => {
            const elapsed = sessionDurationMs(s, nowMs);
            return (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>
                  <span className="font-semibold">{s.workerName}</span>
                  <span className="text-xs text-emerald-800"> · {taskLabel(s)} · {s.storeName ?? "כללי"} · מאז {timeFormat.format(toEpochMs(s.startedAt))}</span>
                </span>
                <span className={elapsed > LONG_SESSION_MS ? "font-semibold text-amber-700" : "font-semibold"}>
                  {formatHoursMinutes(elapsed)}
                  {elapsed > LONG_SESSION_MS && " · אולי שכח לסיים?"}
                </span>
              </div>
            );
          })}
        </section>
      )}

      {showWorker && (
        <TotalsTable
          title="לפי עובד (החודש)"
          totals={totalsByWorker(sessions, nowMs, rateOf).map((t) => ({ ...t, name: workers.get(t.key) ?? t.name }))}
          hrefOf={(t) => hrefFor({ worker: t.key })}
        />
      )}
      <TaskTotalsTable title="לפי משימה (החודש)" totals={totalsByTask(sessions, nowMs)} />
      {supervisor && <TaskTotalsTable title="לפי משימה (מכל הזמנים)" totals={totalsByTask(allSessions, nowMs)} />}
      <TotalsTable
        title="לפי סניף (החודש)"
        totals={totalsByStore(sessions, nowMs, rateOf)}
        payLabel={supervisor ? "עלות" : "שכר"}
      />
      {supervisor && (
        <TotalsTable title="לפי סניף (מכל הזמנים)" totals={totalsByStore(allSessions, nowMs, rateOf)} payLabel="עלות" />
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-base font-semibold text-neutral-900">משמרות</h2>
        {sessions.length === 0 && <p className="text-neutral-500">אין משמרות בחודש הזה.</p>}
        {sessions.map((s) => (
          <SessionRow
            key={s.id}
            session={s}
            nowMs={nowMs}
            showWorker={showWorker}
            supervisor={supervisor}
            rateOf={rateOf}
            // A branch deleted since stays selectable on its own rows, so a correction doesn't drop it.
            stores={
              s.storeId && !storeOptions.some((o) => o.id === s.storeId)
                ? [...storeOptions, { id: s.storeId, name: `${s.storeName ?? ""} (נמחק)` }]
                : storeOptions
            }
          />
        ))}
      </section>

      {supervisor && (
        <AddWorkSessionForm
          stores={storeOptions}
          workers={workerOptions.filter((w) => w.id === OWNER_WORKER_ID || adminUsers.some((u) => u.id === w.id))}
          defaultWorkerId={workerFilter ?? ""}
          addWorkSession={addWorkSession}
        />
      )}
    </div>
  );
}

function SessionRow({
  session: s,
  nowMs,
  showWorker,
  supervisor,
  stores,
  rateOf,
}: {
  session: WorkSession;
  nowMs: number;
  showWorker: boolean;
  supervisor: boolean;
  rateOf: RateOf;
  stores: { id: string; name: string }[];
}) {
  const startMs = toEpochMs(s.startedAt);
  const endMs = s.endedAt ? toEpochMs(s.endedAt) : null;
  const duration = sessionDurationMs(s, nowMs);
  const crossesDay = endMs !== null && dateKeyFormat.format(startMs) !== dateKeyFormat.format(endMs);
  const long = endMs === null && duration > LONG_SESSION_MS;
  const pay = sessionPay(s, nowMs, rateOf);

  const summary = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-col">
        <span className="font-medium text-neutral-900">
          {dayFormat.format(startMs)}
          <span className="font-mono text-neutral-600" dir="ltr">
            {" "}
            {timeFormat.format(startMs)}–{endMs === null ? "..." : timeFormat.format(endMs)}
            {crossesDay && " (+1)"}
          </span>
        </span>
        <span className="text-xs text-neutral-500">
          {showWorker && `${s.workerName} · `}
          {taskLabel(s)} · {s.storeName ?? "כללי"}
          {s.editedByName && ` · תוקן ע״י ${s.editedByName}`}
        </span>
      </div>
      <span className={`font-semibold ${endMs === null ? (long ? "text-amber-700" : "text-emerald-700") : "text-neutral-900"}`}>
        {formatHoursMinutes(duration)}
        {endMs === null && (long ? " · אולי שכח לסיים?" : " · בעבודה")}
        {pay !== null && <span className="mr-2 text-xs font-normal text-emerald-700">{formatShekels(pay)}</span>}
      </span>
    </div>
  );

  if (!supervisor) {
    return <div className="rounded-xl border border-neutral-200 bg-white p-3">{summary}</div>;
  }
  return (
    <details className="rounded-xl border border-neutral-200 bg-white p-3">
      <summary className="cursor-pointer list-none">{summary}</summary>
      <EditWorkSessionForm
        stores={stores}
        startedAt={toLocalDateTimeInput(startMs)}
        endedAt={endMs === null ? "" : toLocalDateTimeInput(endMs)}
        storeId={s.storeId ?? ""}
        taskKind={s.taskKind}
        taskNote={s.taskNote}
        isOpen={endMs === null}
        updateWorkSession={updateWorkSession.bind(null, s.id)}
        deleteWorkSession={deleteWorkSession.bind(null, s.id)}
      />
    </details>
  );
}

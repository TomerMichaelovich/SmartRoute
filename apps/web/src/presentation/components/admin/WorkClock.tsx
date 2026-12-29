"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { formatElapsed } from "@smartroute/core/domain/entities/work-session";
import type { WorkClockState } from "@/src/presentation/actions/admin-work-actions";
import { TaskPicker } from "./TaskPicker";

type ClockAction = (prev: WorkClockState, formData: FormData) => Promise<WorkClockState>;

interface WorkClockProps {
  /** The running session, or null when clocked out. */
  running: { startedAtMs: number; storeName: string | null; taskLabel: string } | null;
  /** Branches this login may clock in on. */
  stores: { id: string; name: string }[];
  defaultStoreId: string;
  startWork: ClockAction;
  switchWorkTask: ClockAction;
  stopWork: () => Promise<void>;
}

function SubmitButton({ children, className }: { children: string; className: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`rounded-lg px-4 py-1.5 font-semibold disabled:opacity-60 ${className}`}>
      {pending ? "רגע..." : children}
    </button>
  );
}

function Elapsed({ startedAtMs }: { startedAtMs: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className="font-mono text-base font-bold tabular-nums" dir="ltr" suppressHydrationWarning>
      {formatElapsed(now - startedAtMs)}
    </span>
  );
}

function ErrorLine({ state }: { state: WorkClockState }) {
  if (!state) return null;
  return <p className="mx-auto w-full max-w-2xl px-5 pb-2 text-xs text-red-600">{state.message}</p>;
}

const hoursLink = (
  <Link href="/admin/work" className="text-xs font-medium underline-offset-2 hover:underline">
    השעות שלי
  </Link>
);

/** While working: the task's clock, switching task, and clocking out. */
function RunningBar({
  running,
  switchWorkTask,
  stopWork,
}: Pick<WorkClockProps, "switchWorkTask" | "stopWork"> & { running: NonNullable<WorkClockProps["running"]> }) {
  const [switching, setSwitching] = useState(false);
  const [state, action] = useActionState(async (prev: WorkClockState, formData: FormData) => {
    const next = await switchWorkTask(prev, formData);
    if (!next) setSwitching(false);
    return next;
  }, null);

  return (
    <div className="border-b border-emerald-200 bg-emerald-50 text-emerald-900">
      <div className="mx-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 px-5 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" aria-hidden />
          <span className="font-semibold">בעבודה</span>
          {/* Keyed by start: a task switch restarts the clock for the new task. */}
          <Elapsed key={running.startedAtMs} startedAtMs={running.startedAtMs} />
          <span className="text-xs text-emerald-700">
            · {running.taskLabel} · {running.storeName ?? "כללי"}
          </span>
          {!switching && (
            <button type="button" onClick={() => setSwitching(true)} className="text-xs font-medium underline-offset-2 hover:underline">
              החלף משימה
            </button>
          )}
        </div>
        <div className="flex items-center gap-3">
          {hoursLink}
          <form action={stopWork}>
            <SubmitButton className="bg-red-600 text-white">סיים עבודה</SubmitButton>
          </form>
        </div>
      </div>
      {switching && (
        <form action={action} className="mx-auto flex w-full max-w-2xl flex-wrap items-center gap-2 px-5 pb-2">
          <span className="text-xs">משימה חדשה:</span>
          <TaskPicker variant="bar" />
          <SubmitButton className="bg-emerald-600 text-xs text-white">החלף</SubmitButton>
          <button type="button" onClick={() => setSwitching(false)} className="text-xs text-emerald-700 hover:underline">
            ביטול
          </button>
        </form>
      )}
      <ErrorLine state={state} />
    </div>
  );
}

/** Clocked out: pick a task (and optionally a branch), then clock in. */
function IdleBar({ stores, defaultStoreId, startWork }: Pick<WorkClockProps, "stores" | "defaultStoreId" | "startWork">) {
  const [state, action] = useActionState(startWork, null);
  return (
    <div className="border-b border-neutral-200 bg-neutral-50 text-neutral-700">
      <form action={action} className="mx-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 px-5 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" aria-hidden />
          <span className="text-xs">לא בעבודה</span>
          <TaskPicker variant="bar" />
          <select
            name="storeId"
            defaultValue={defaultStoreId}
            aria-label="על איזה סניף עובדים"
            className="max-w-52 rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs"
          >
            <option value="">כללי (ללא סניף)</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-3">
          {hoursLink}
          <SubmitButton className="bg-emerald-600 text-white">התחל עבודה</SubmitButton>
        </div>
      </form>
      <ErrorLine state={state} />
    </div>
  );
}

/**
 * The punch clock under the admin header: pick a task and clock in before
 * working, out after. Times are the server's, so closing the tab doesn't stop
 * the clock - only "סיים עבודה" does.
 */
export function WorkClock({ running, stores, defaultStoreId, startWork, switchWorkTask, stopWork }: WorkClockProps) {
  if (running) return <RunningBar running={running} switchWorkTask={switchWorkTask} stopWork={stopWork} />;
  return <IdleBar stores={stores} defaultStoreId={defaultStoreId} startWork={startWork} />;
}

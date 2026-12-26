"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { formatElapsed } from "@smartroute/core/domain/entities/work-session";

interface WorkClockProps {
  /** The running session, or null when clocked out. */
  running: { startedAtMs: number; storeName: string | null } | null;
  /** Branches this login may clock in on. */
  stores: { id: string; name: string }[];
  defaultStoreId: string;
  startWork: (formData: FormData) => Promise<void>;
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

/**
 * The punch clock under the admin header: clock in before working, out after.
 * Times are the server's, so closing the tab doesn't stop the clock - only
 * "סיים עבודה" does.
 */
export function WorkClock({ running, stores, defaultStoreId, startWork, stopWork }: WorkClockProps) {
  const hoursLink = (
    <Link href="/admin/work" className="text-xs font-medium underline-offset-2 hover:underline">
      השעות שלי
    </Link>
  );

  if (running) {
    return (
      <div className="border-b border-emerald-200 bg-emerald-50 text-emerald-900">
        <div className="mx-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 px-5 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" aria-hidden />
            <span className="font-semibold">בעבודה</span>
            <Elapsed startedAtMs={running.startedAtMs} />
            <span className="text-xs text-emerald-700">· {running.storeName ?? "כללי"}</span>
          </div>
          <div className="flex items-center gap-3">
            {hoursLink}
            <form action={stopWork}>
              <SubmitButton className="bg-red-600 text-white">סיים עבודה</SubmitButton>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="border-b border-neutral-200 bg-neutral-50 text-neutral-700">
      <form
        action={startWork}
        className="mx-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 px-5 py-2"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-neutral-300" aria-hidden />
          <span className="text-xs">לא בעבודה</span>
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
    </div>
  );
}

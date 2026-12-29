"use client";

import { useActionState } from "react";
import type { WorkTaskKind } from "@smartroute/core/domain/entities/work-session";
import type { WorkSessionFormState } from "@/src/presentation/actions/admin-work-actions";
import { TaskPicker } from "./TaskPicker";

type StoreOption = { id: string; name: string };

const inputClass = "rounded-lg border border-neutral-300 bg-white p-1.5 text-sm";

function StoreSelect({ stores, defaultValue }: { stores: StoreOption[]; defaultValue: string }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-neutral-600">
      סניף
      <select name="storeId" defaultValue={defaultValue} className={inputClass}>
        <option value="">כללי (ללא סניף)</option>
        {stores.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function Feedback({ state }: { state: WorkSessionFormState }) {
  if (!state) return null;
  return state.status === "error" ? (
    <p className="text-xs text-red-600">{state.message}</p>
  ) : (
    <p className="text-xs text-emerald-700">נשמר</p>
  );
}

interface EditWorkSessionFormProps {
  stores: StoreOption[];
  /** datetime-local values, Israel time. endedAt "" = still running. */
  startedAt: string;
  endedAt: string;
  storeId: string;
  /** null on a session from before tasks. */
  taskKind: WorkTaskKind | null;
  taskNote: string | null;
  isOpen: boolean;
  updateWorkSession: (prev: WorkSessionFormState, formData: FormData) => Promise<WorkSessionFormState>;
  deleteWorkSession: () => Promise<void>;
}

/** A supervisor's correction of one session, folded under its row. */
export function EditWorkSessionForm({
  stores,
  startedAt,
  endedAt,
  storeId,
  taskKind,
  taskNote,
  isOpen,
  updateWorkSession,
  deleteWorkSession,
}: EditWorkSessionFormProps) {
  const [state, action, pending] = useActionState(updateWorkSession, null);
  return (
    <div className="mt-2 flex flex-col gap-2 rounded-lg bg-neutral-50 p-3">
      <form action={action} className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs text-neutral-600">
          התחלה
          <input type="datetime-local" name="startedAt" defaultValue={startedAt} required className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-neutral-600">
          סיום{isOpen && " (ריק = עדיין בעבודה)"}
          <input type="datetime-local" name="endedAt" defaultValue={endedAt} required={!isOpen} className={inputClass} />
        </label>
        <TaskPicker variant="form" defaultKind={taskKind ?? ""} defaultNote={taskNote ?? ""} allowNone={taskKind === null} />
        <StoreSelect stores={stores} defaultValue={storeId} />
        <button type="submit" disabled={pending} className="rounded-lg bg-cyan-600 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60">
          {pending ? "שומר..." : "שמור תיקון"}
        </button>
      </form>
      <Feedback state={state} />
      <form
        action={deleteWorkSession}
        onSubmit={(e) => {
          if (!confirm("למחוק את המשמרת הזו? הפעולה בלתי הפיכה.")) e.preventDefault();
        }}
      >
        <button type="submit" className="text-xs text-red-600 hover:underline">
          מחק משמרת
        </button>
      </form>
    </div>
  );
}

interface AddWorkSessionFormProps {
  stores: StoreOption[];
  workers: { id: string; name: string }[];
  defaultWorkerId: string;
  addWorkSession: (prev: WorkSessionFormState, formData: FormData) => Promise<WorkSessionFormState>;
}

/** For a stretch of work someone forgot to clock. */
export function AddWorkSessionForm({ stores, workers, defaultWorkerId, addWorkSession }: AddWorkSessionFormProps) {
  const [state, action, pending] = useActionState(addWorkSession, null);
  return (
    <details className="rounded-xl border border-neutral-200 bg-white p-4">
      <summary className="cursor-pointer text-sm font-semibold text-neutral-900">הוספת משמרת ידנית</summary>
      <p className="mt-1 text-xs text-neutral-500">למי ששכח להתחיל את השעון. המשמרת תסומן כמשמרת שהוזנה ידנית.</p>
      <form action={action} className="mt-3 flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs text-neutral-600">
          עובד
          <select name="workerId" defaultValue={defaultWorkerId} required className={inputClass}>
            <option value="" disabled>
              בחרו עובד
            </option>
            {workers.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-neutral-600">
          התחלה
          <input type="datetime-local" name="startedAt" required className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-neutral-600">
          סיום
          <input type="datetime-local" name="endedAt" required className={inputClass} />
        </label>
        <TaskPicker variant="form" />
        <StoreSelect stores={stores} defaultValue="" />
        <button type="submit" disabled={pending} className="rounded-lg bg-cyan-600 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60">
          {pending ? "מוסיף..." : "הוסף"}
        </button>
      </form>
      <div className="mt-2">
        <Feedback state={state} />
      </div>
    </details>
  );
}

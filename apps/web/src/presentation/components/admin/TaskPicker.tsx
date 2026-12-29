"use client";

import { useState } from "react";
import {
  NO_TASK_LABEL,
  TASK_NOTE_MAX_LENGTH,
  WORK_TASK_KINDS,
  WORK_TASK_LABELS,
  type WorkTaskKind,
} from "@smartroute/core/domain/entities/work-session";

interface TaskPickerProps {
  /** "" = nothing picked yet. */
  defaultKind?: WorkTaskKind | "";
  defaultNote?: string;
  /** Offer "ללא משימה" (a supervisor's row from before tasks); otherwise a task must be picked. */
  allowNone?: boolean;
  /** The clock bar's compact inputs, or the correction forms' labelled ones. */
  variant: "bar" | "form";
}

/** The task select (fields taskKind, taskNote); "אחר" opens a text box for what the task is. */
export function TaskPicker({ defaultKind = "", defaultNote = "", allowNone = false, variant }: TaskPickerProps) {
  const [kind, setKind] = useState<string>(defaultKind);
  const control =
    variant === "bar"
      ? "rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs"
      : "rounded-lg border border-neutral-300 bg-white p-1.5 text-sm";

  const select = (
    <select
      name="taskKind"
      value={kind}
      onChange={(e) => setKind(e.target.value)}
      required={!allowNone}
      aria-label="על מה עובדים"
      className={control}
    >
      {allowNone ? <option value="">{NO_TASK_LABEL}</option> : <option value="" disabled>בחרו משימה</option>}
      {WORK_TASK_KINDS.map((k) => (
        <option key={k} value={k}>
          {WORK_TASK_LABELS[k]}
        </option>
      ))}
    </select>
  );
  const note = kind === "other" && (
    <input
      name="taskNote"
      defaultValue={defaultNote}
      required
      maxLength={TASK_NOTE_MAX_LENGTH}
      placeholder="מה המשימה?"
      aria-label="תיאור המשימה"
      autoFocus={variant === "bar"}
      className={`${control} w-40`}
    />
  );

  if (variant === "bar") {
    return (
      <>
        {select}
        {note}
      </>
    );
  }
  return (
    <>
      <label className="flex flex-col gap-1 text-xs text-neutral-600">
        משימה
        {select}
      </label>
      {note && (
        <label className="flex flex-col gap-1 text-xs text-neutral-600">
          תיאור
          {note}
        </label>
      )}
    </>
  );
}

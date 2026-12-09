"use client";

import { useActionState, useState } from "react";
import type { UserLifecycleStatus } from "@smartroute/core/application/analytics/user-insights";
import type { SendNotificationState } from "@/src/presentation/actions/admin-notification-actions";
import {
  NOTIFICATION_BODY_MAX,
  NOTIFICATION_TITLE_MAX,
  RECENT_NOTIFICATION_DAYS,
} from "@/src/presentation/lib/admin-notification-limits";
import { NOTIFICATION_PRESETS } from "@/src/presentation/lib/admin-notification-presets";

export interface SegmentOption {
  status: UserLifecycleStatus;
  label: string;
  users: number;
  /** Users with a registered phone. */
  reachable: number;
  /** Of `reachable`, those who got an admin notification within RECENT_NOTIFICATION_DAYS. */
  recentlyNotified: number;
  /** The last notification sent to this segment, already formatted ("לפני 3 ימים"). */
  lastSentLabel: string | null;
}

interface SegmentNotificationFormProps {
  segments: SegmentOption[];
  defaultSegment: UserLifecycleStatus;
  sendNotification: (prev: SendNotificationState, formData: FormData) => Promise<SendNotificationState>;
}

export function SegmentNotificationForm({ segments, defaultSegment, sendNotification }: SegmentNotificationFormProps) {
  const [state, action, pending] = useActionState(sendNotification, null);
  const [segment, setSegment] = useState(defaultSegment);
  const [title, setTitle] = useState(NOTIFICATION_PRESETS[defaultSegment].title);
  const [body, setBody] = useState(NOTIFICATION_PRESETS[defaultSegment].body);
  const [skipRecent, setSkipRecent] = useState(true);
  const selected = segments.find((s) => s.status === segment);
  const reachable = (selected?.reachable ?? 0) - (skipRecent ? (selected?.recentlyNotified ?? 0) : 0);
  const preset = NOTIFICATION_PRESETS[segment];
  const isPreset = title === preset.title && body === preset.body;

  // Switching segment loads that segment's ready-made text - unless the admin
  // already edited the current one, which is kept rather than silently lost.
  const changeSegment = (next: UserLifecycleStatus) => {
    if (isPreset || (!title && !body)) {
      setTitle(NOTIFICATION_PRESETS[next].title);
      setBody(NOTIFICATION_PRESETS[next].body);
    }
    setSegment(next);
  };
  const restorePreset = () => {
    setTitle(preset.title);
    setBody(preset.body);
  };

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(`לשלוח את ההתראה ל-${reachable} משתמשים בקבוצה "${selected?.label}"? אי אפשר לבטל אחרי השליחה.`)) {
          e.preventDefault();
        }
      }}
      className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-4"
    >
      <label className="flex flex-col gap-1 text-sm text-neutral-600">
        למי לשלוח
        <select
          name="segment"
          value={segment}
          onChange={(e) => changeSegment(e.target.value as UserLifecycleStatus)}
          className="rounded-lg border border-neutral-300 p-2"
        >
          {segments.map((s) => (
            <option key={s.status} value={s.status}>
              {s.label} ({s.users})
            </option>
          ))}
        </select>
        <span className="text-xs text-neutral-500">
          {selected?.users ?? 0} משתמשים בקבוצה, מתוכם {selected?.reachable ?? 0} עם טלפון רשום
        </span>
        {selected?.lastSentLabel && (
          <span className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
            לקבוצה הזו כבר נשלחה התראה {selected.lastSentLabel}
          </span>
        )}
      </label>

      <label className="flex items-center gap-2 text-sm text-neutral-600">
        <input
          type="checkbox"
          name="skipRecent"
          checked={skipRecent}
          onChange={(e) => setSkipRecent(e.target.checked)}
        />
        לדלג על מי שקיבל התראה ב-{RECENT_NOTIFICATION_DAYS} הימים האחרונים
        {selected && selected.recentlyNotified > 0 && ` (${selected.recentlyNotified} משתמשים)`}
      </label>

      <div className="flex items-center justify-between gap-2 text-xs">
        <span className={isPreset ? "text-emerald-700" : "text-neutral-500"}>
          {isPreset ? "נוסח מוכן לקבוצה הזו - אפשר לשלוח כמו שהוא או לערוך" : "נוסח ערוך"}
        </span>
        {!isPreset && (
          <button type="button" onClick={restorePreset} className="text-cyan-700 hover:underline">
            החזר לנוסח המוכן
          </button>
        )}
      </div>

      <label className="flex flex-col gap-1 text-sm text-neutral-600">
        כותרת
        <input
          name="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={NOTIFICATION_TITLE_MAX}
          required
          placeholder="למשל: מתגעגעים אליכם 🛒"
          className="rounded-lg border border-neutral-300 p-2"
        />
        <span className="text-xs text-neutral-400">
          {title.length}/{NOTIFICATION_TITLE_MAX}
        </span>
      </label>

      <label className="flex flex-col gap-1 text-sm text-neutral-600">
        תוכן
        <textarea
          name="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={NOTIFICATION_BODY_MAX}
          required
          rows={3}
          placeholder="למשל: הרשימה שלכם מחכה - NAVIO תוביל אתכם בסניף במסלול הקצר ביותר."
          className="rounded-lg border border-neutral-300 p-2"
        />
        <span className="text-xs text-neutral-400">
          {body.length}/{NOTIFICATION_BODY_MAX}
        </span>
      </label>

      {(title || body) && (
        <div className="flex flex-col gap-1">
          <span className="text-xs text-neutral-500">תצוגה מקדימה</span>
          <div className="rounded-xl bg-neutral-800 p-3 text-white shadow">
            <div className="text-xs text-neutral-300">NAVIO</div>
            <div className="font-semibold">{title}</div>
            <div className="text-neutral-200">{body}</div>
          </div>
        </div>
      )}

      {state?.status === "error" && <p className="text-sm text-red-600">{state.message}</p>}
      {state?.status === "sent" && (
        <p className="rounded-lg bg-emerald-50 p-2 text-sm text-emerald-800">
          נשלח ל-{state.users} משתמשים ({state.accepted} מתוך {state.devices} מכשירים התקבלו)
          {state.skippedRecent > 0 && `, ${state.skippedRecent} דולגו כי קיבלו התראה לאחרונה`}.
        </p>
      )}

      <button
        type="submit"
        disabled={pending || reachable === 0}
        className="self-start rounded-lg bg-cyan-600 px-4 py-2 font-semibold text-white disabled:bg-neutral-300"
      >
        {pending ? "שולח..." : `שלח ל-${reachable} משתמשים`}
      </button>
    </form>
  );
}

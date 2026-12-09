import Link from "next/link";
import { toEpochMs } from "@smartroute/core/application/analytics/user-insights";
import { adminNotificationRepository } from "@/src/infrastructure/container";
import { sendSegmentNotification } from "@/src/presentation/actions/admin-notification-actions";
import { requireAdminPage } from "@/src/presentation/auth/admin";
import { SegmentNotificationForm } from "@/src/presentation/components/admin/SegmentNotificationForm";
import {
  LIFECYCLE_LABEL,
  formatDateTime,
  formatRelative,
} from "@/src/presentation/components/admin/user-display";
import {
  RECENT_NOTIFICATION_DAYS,
  SHOPPED_WINDOW_DAYS,
} from "@/src/presentation/lib/admin-notification-limits";
import { isLifecycleStatus, LIFECYCLE_STATUSES, listUsersBySegment } from "@/src/presentation/lib/user-segments";

const DAY_MS = 24 * 60 * 60 * 1000;
const HISTORY_LIMIT = 30;

export default async function AdminNotifyUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ segment?: string }>;
}) {
  await requireAdminPage("customers");
  const { segment } = await searchParams;
  const now = new Date();
  const [bySegment, history, recentlyNotified] = await Promise.all([
    listUsersBySegment(),
    adminNotificationRepository.listRecent(HISTORY_LIMIT, SHOPPED_WINDOW_DAYS),
    adminNotificationRepository.findUserIdsNotifiedSince(
      new Date(now.getTime() - RECENT_NOTIFICATION_DAYS * DAY_MS).toISOString(),
    ),
  ]);

  const segments = LIFECYCLE_STATUSES.map((status) => {
    const reachable = bySegment[status].filter((m) => m.reachable);
    // History is newest first.
    const lastSent = history.find((h) => h.segment === status);
    return {
      status,
      label: LIFECYCLE_LABEL[status],
      users: bySegment[status].length,
      reachable: reachable.length,
      recentlyNotified: reachable.filter((m) => recentlyNotified.has(m.userId)).length,
      lastSentLabel: lastSent ? formatRelative(lastSent.createdAt, now) : null,
    };
  });

  const percent = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "—");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Link href="/admin/users" className="text-xs text-cyan-700 hover:underline">
          → חזרה למשתמשים
        </Link>
        <h1 className="text-lg font-semibold text-neutral-900">שליחת התראה למשתמשים</h1>
        <p className="text-neutral-500">
          ההתראה תופיע בטלפון של כל משתמש בקבוצה שהאפליקציה מחוברת אצלו לחשבון. הקשה עליה פותחת את האפליקציה.
          &quot;בסיכון נטישה&quot; = קנו לפחות פעם אחת ולא היו פעילים 15-45 יום.
        </p>
      </div>

      <SegmentNotificationForm
        segments={segments}
        defaultSegment={segment && isLifecycleStatus(segment) ? segment : "at_risk"}
        sendNotification={sendSegmentNotification}
      />

      <div className="flex flex-col gap-2">
        <h2 className="text-base font-semibold text-neutral-900">התראות שנשלחו</h2>
        <p className="text-xs text-neutral-500">
          &quot;פתחו&quot; = הקישו על ההתראה (נספר רק מגרסת אפליקציה שמדווחת על כך). &quot;קנו&quot; = סיימו קנייה
          באפליקציה תוך {SHOPPED_WINDOW_DAYS} ימים מהשליחה.
        </p>
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-neutral-500">
              <tr>
                <th className="p-2 text-start">התראה</th>
                <th className="p-2 text-start">נשלחה</th>
                <th className="p-2 text-start">קבוצה</th>
                <th className="p-2 text-start">נמענים</th>
                <th className="p-2 text-start">פתחו</th>
                <th className="p-2 text-start">קנו</th>
              </tr>
            </thead>
            <tbody>
              {history.length === 0 && (
                <tr>
                  <td className="p-2 text-neutral-400" colSpan={6}>
                    עוד לא נשלחו התראות
                  </td>
                </tr>
              )}
              {history.map((h) => {
                const windowOpen = now.getTime() - toEpochMs(h.createdAt) < SHOPPED_WINDOW_DAYS * DAY_MS;
                return (
                  <tr key={h.id} className="border-t border-neutral-100 align-top">
                    <td className="p-2">
                      <div className="font-medium">{h.title}</div>
                      <div className="text-xs text-neutral-500">{h.body}</div>
                    </td>
                    <td className="p-2">
                      <div className="whitespace-nowrap" title={formatDateTime(h.createdAt)}>
                        {formatRelative(h.createdAt, now)}
                      </div>
                      <div className="text-xs text-neutral-500">{h.sentByName}</div>
                    </td>
                    <td className="whitespace-nowrap p-2">
                      {isLifecycleStatus(h.segment) ? LIFECYCLE_LABEL[h.segment] : h.segment}
                    </td>
                    <td className="p-2">
                      <div>{h.recipientCount}</div>
                      <div className="whitespace-nowrap text-xs text-neutral-500">
                        {h.acceptedCount}/{h.deviceCount} מכשירים
                        {h.skippedRecentCount > 0 && ` · ${h.skippedRecentCount} דולגו`}
                      </div>
                    </td>
                    <td className="whitespace-nowrap p-2">
                      {h.openedCount} ({percent(h.openedCount, h.recipientCount)})
                    </td>
                    <td className="whitespace-nowrap p-2">
                      {h.shoppedCount} ({percent(h.shoppedCount, h.recipientCount)})
                      {windowOpen && <div className="text-xs text-neutral-400">עדיין נמדד</div>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

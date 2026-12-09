import Link from "next/link";
import { sendSegmentNotification } from "@/src/presentation/actions/admin-notification-actions";
import { requireAdminPage } from "@/src/presentation/auth/admin";
import { SegmentNotificationForm } from "@/src/presentation/components/admin/SegmentNotificationForm";
import { LIFECYCLE_LABEL } from "@/src/presentation/components/admin/user-display";
import { isLifecycleStatus, LIFECYCLE_STATUSES, listUsersBySegment } from "@/src/presentation/lib/user-segments";

export default async function AdminNotifyUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ segment?: string }>;
}) {
  await requireAdminPage("customers");
  const { segment } = await searchParams;
  const bySegment = await listUsersBySegment();
  const segments = LIFECYCLE_STATUSES.map((status) => ({
    status,
    label: LIFECYCLE_LABEL[status],
    users: bySegment[status].length,
    reachable: bySegment[status].filter((m) => m.reachable).length,
  }));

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
    </div>
  );
}

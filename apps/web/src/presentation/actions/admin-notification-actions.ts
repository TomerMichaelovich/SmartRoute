"use server";

import { NOTIFICATION_BODY_MAX, NOTIFICATION_TITLE_MAX } from "@/src/presentation/lib/admin-notification-limits";
import { requireAdmin } from "@/src/presentation/auth/admin";
import { sendAdminMessage } from "@/src/presentation/lib/list-push";
import { isLifecycleStatus, listUsersBySegment } from "@/src/presentation/lib/user-segments";


export type SendNotificationState =
  | null
  | { status: "error"; message: string }
  | { status: "sent"; users: number; devices: number; accepted: number };

/**
 * Sends a phone notification to everyone currently in a lifecycle segment
 * (e.g. "at risk"). The segment is recomputed here, not taken from the page,
 * so it reflects who's in it at the moment of sending.
 */
export async function sendSegmentNotification(
  _prev: SendNotificationState,
  formData: FormData,
): Promise<SendNotificationState> {
  await requireAdmin("customers");
  const segment = String(formData.get("segment") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (!isLifecycleStatus(segment)) return { status: "error", message: "יש לבחור קבוצת משתמשים" };
  if (!title || !body) return { status: "error", message: "יש למלא כותרת ותוכן" };
  if (title.length > NOTIFICATION_TITLE_MAX || body.length > NOTIFICATION_BODY_MAX) {
    return { status: "error", message: `כותרת עד ${NOTIFICATION_TITLE_MAX} תווים, תוכן עד ${NOTIFICATION_BODY_MAX}` };
  }

  const reachable = (await listUsersBySegment())[segment].filter((m) => m.reachable).map((m) => m.userId);
  if (reachable.length === 0) return { status: "error", message: "אין בקבוצה הזו משתמשים עם טלפון רשום" };

  try {
    const { devices, accepted } = await sendAdminMessage(reachable, title, body);
    return { status: "sent", users: reachable.length, devices, accepted };
  } catch (error) {
    console.error("[admin-notification] send failed", error);
    return { status: "error", message: "השליחה נכשלה, נסו שוב" };
  }
}

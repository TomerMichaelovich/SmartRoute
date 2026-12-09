"use server";

import { revalidatePath } from "next/cache";
import { adminNotificationRepository } from "@/src/infrastructure/container";
import {
  NOTIFICATION_BODY_MAX,
  NOTIFICATION_TITLE_MAX,
  RECENT_NOTIFICATION_DAYS,
} from "@/src/presentation/lib/admin-notification-limits";
import { requireAdmin } from "@/src/presentation/auth/admin";
import { sendAdminMessage } from "@/src/presentation/lib/list-push";
import { isLifecycleStatus, listUsersBySegment } from "@/src/presentation/lib/user-segments";

const DAY_MS = 24 * 60 * 60 * 1000;

export type SendNotificationState =
  | null
  | { status: "error"; message: string }
  | { status: "sent"; users: number; devices: number; accepted: number; skippedRecent: number };

/**
 * Sends a phone notification to everyone currently in a lifecycle segment
 * (e.g. "at risk") and logs it with its recipients. The segment is recomputed
 * here, not taken from the page, so it reflects who's in it at the moment of
 * sending. Unless unchecked, users notified in the last few days are skipped.
 */
export async function sendSegmentNotification(
  _prev: SendNotificationState,
  formData: FormData,
): Promise<SendNotificationState> {
  const principal = await requireAdmin("customers");
  const segment = String(formData.get("segment") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const skipRecent = formData.get("skipRecent") === "on";
  if (!isLifecycleStatus(segment)) return { status: "error", message: "יש לבחור קבוצת משתמשים" };
  if (!title || !body) return { status: "error", message: "יש למלא כותרת ותוכן" };
  if (title.length > NOTIFICATION_TITLE_MAX || body.length > NOTIFICATION_BODY_MAX) {
    return { status: "error", message: `כותרת עד ${NOTIFICATION_TITLE_MAX} תווים, תוכן עד ${NOTIFICATION_BODY_MAX}` };
  }

  const now = new Date();
  const reachable = (await listUsersBySegment())[segment].filter((m) => m.reachable).map((m) => m.userId);
  const recentlyNotified = skipRecent
    ? await adminNotificationRepository.findUserIdsNotifiedSince(
        new Date(now.getTime() - RECENT_NOTIFICATION_DAYS * DAY_MS).toISOString(),
      )
    : new Set<string>();
  const recipients = reachable.filter((id) => !recentlyNotified.has(id));
  const skippedRecent = reachable.length - recipients.length;
  if (recipients.length === 0) {
    return {
      status: "error",
      message:
        skippedRecent > 0
          ? `כל המשתמשים בקבוצה קיבלו התראה ב-${RECENT_NOTIFICATION_DAYS} הימים האחרונים`
          : "אין בקבוצה הזו משתמשים עם טלפון רשום",
    };
  }

  const id = crypto.randomUUID();
  await adminNotificationRepository.create(
    {
      id,
      segment,
      title,
      body,
      sentByAdminUserId: principal.kind === "user" ? principal.id : null,
      sentByName: principal.kind === "user" ? principal.displayName : "בעלים",
      skippedRecentCount: skippedRecent,
      createdAt: now.toISOString(),
    },
    recipients,
  );

  try {
    const { devices, accepted } = await sendAdminMessage(id, recipients, title, body);
    await adminNotificationRepository.setDeliveryCounts(id, devices, accepted);
    revalidatePath("/admin/users/notify");
    return { status: "sent", users: recipients.length, devices, accepted, skippedRecent };
  } catch (error) {
    console.error("[admin-notification] send failed", error);
    await adminNotificationRepository.delete(id).catch(() => {});
    return { status: "error", message: "השליחה נכשלה, נסו שוב" };
  }
}

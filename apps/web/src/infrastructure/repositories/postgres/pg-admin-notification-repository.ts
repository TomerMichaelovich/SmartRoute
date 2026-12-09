import { and, desc, eq, gte, isNull, sql } from "drizzle-orm";
import { db } from "../../db/client";
import { adminNotificationRecipients, adminNotifications } from "../../db/schema";
import type {
  AdminNotificationRecord,
  IAdminNotificationRepository,
  NewAdminNotification,
} from "../interfaces/admin-notification-repository";

const INSERT_CHUNK = 1000;
const n = adminNotifications;
const r = adminNotificationRecipients;

export class PgAdminNotificationRepository implements IAdminNotificationRepository {
  async create(notification: NewAdminNotification, recipientUserIds: string[]): Promise<void> {
    await db.insert(n).values({ ...notification, deviceCount: 0, acceptedCount: 0 });
    for (let i = 0; i < recipientUserIds.length; i += INSERT_CHUNK) {
      await db
        .insert(r)
        .values(recipientUserIds.slice(i, i + INSERT_CHUNK).map((userId) => ({ notificationId: notification.id, userId })))
        .onConflictDoNothing();
    }
  }

  async setDeliveryCounts(id: string, deviceCount: number, acceptedCount: number): Promise<void> {
    await db.update(n).set({ deviceCount, acceptedCount }).where(eq(n.id, id));
  }

  async delete(id: string): Promise<void> {
    await db.delete(r).where(eq(r.notificationId, id));
    await db.delete(n).where(eq(n.id, id));
  }

  async listRecent(limit: number, shoppedWithinDays: number): Promise<AdminNotificationRecord[]> {
    const window = sql.raw(`interval '${Math.floor(shoppedWithinDays)} days'`);
    return db
      .select({
        id: n.id,
        segment: n.segment,
        title: n.title,
        body: n.body,
        sentByAdminUserId: n.sentByAdminUserId,
        sentByName: n.sentByName,
        skippedRecentCount: n.skippedRecentCount,
        createdAt: n.createdAt,
        deviceCount: n.deviceCount,
        acceptedCount: n.acceptedCount,
        // Correlated subqueries spelled out with table aliases: drizzle renders
        // interpolated columns unqualified here, so "user_id"/"created_at" would
        // silently bind to the inner table instead of the outer row.
        recipientCount: sql<number>`(
          select count(*) from admin_notification_recipients rc
          where rc.notification_id = admin_notifications.id
        )`.mapWith(Number),
        openedCount: sql<number>`(
          select count(*) from admin_notification_recipients rc
          where rc.notification_id = admin_notifications.id and rc.opened_at is not null
        )`.mapWith(Number),
        shoppedCount: sql<number>`(
          select count(*) from admin_notification_recipients rc
          where rc.notification_id = admin_notifications.id and exists (
            select 1 from shopping_trips t
            where t.user_id = rc.user_id
              and t.completed_at > admin_notifications.created_at
              and t.completed_at <= admin_notifications.created_at + ${window}
          )
        )`.mapWith(Number),
      })
      .from(n)
      .orderBy(desc(n.createdAt))
      .limit(limit);
  }

  async findUserIdsNotifiedSince(since: string): Promise<Set<string>> {
    const rows = await db
      .selectDistinct({ userId: r.userId })
      .from(r)
      .innerJoin(n, eq(n.id, r.notificationId))
      .where(gte(n.createdAt, since));
    return new Set(rows.map((row) => row.userId));
  }

  async markOpened(notificationId: string, userId: string): Promise<void> {
    await db
      .update(r)
      .set({ openedAt: new Date().toISOString() })
      .where(and(eq(r.notificationId, notificationId), eq(r.userId, userId), isNull(r.openedAt)));
  }
}

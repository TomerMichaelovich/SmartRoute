export interface NewAdminNotification {
  id: string;
  segment: string;
  title: string;
  body: string;
  sentByAdminUserId: string | null;
  sentByName: string;
  skippedRecentCount: number;
  createdAt: string;
}

/** A sent notification with how its recipients responded. */
export interface AdminNotificationRecord extends NewAdminNotification {
  deviceCount: number;
  acceptedCount: number;
  recipientCount: number;
  /** Recipients whose app reported a tap on the notification. */
  openedCount: number;
  /** Recipients who completed a shopping trip within the attribution window after the send. */
  shoppedCount: number;
}

/** Log of the phone notifications sent from the admin panel. */
export interface IAdminNotificationRepository {
  /** Logs a notification and its recipients before it's sent, so taps on it can be recorded. */
  create(notification: NewAdminNotification, recipientUserIds: string[]): Promise<void>;
  setDeliveryCounts(id: string, deviceCount: number, acceptedCount: number): Promise<void>;
  /** For a send that failed outright - nobody got it, so it shouldn't count toward the per-user cap. */
  delete(id: string): Promise<void>;
  /** Newest first; `shoppedWithinDays` is the window for `shoppedCount`. */
  listRecent(limit: number, shoppedWithinDays: number): Promise<AdminNotificationRecord[]>;
  findUserIdsNotifiedSince(since: string): Promise<Set<string>>;
  /** Only the first tap counts; a no-op for a user who wasn't a recipient. */
  markOpened(notificationId: string, userId: string): Promise<void>;
}

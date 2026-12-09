import "server-only";
import {
  getUserLifecycleStatus,
  type UserLifecycleStatus,
} from "@smartroute/core/application/analytics/user-insights";
import { pushTokenRepository, userAdminRepository } from "@/src/infrastructure/container";
import { lastActiveAt } from "@/src/presentation/components/admin/user-display";

export const LIFECYCLE_STATUSES: UserLifecycleStatus[] = ["new", "not_activated", "active", "at_risk", "dormant"];

export function isLifecycleStatus(value: string): value is UserLifecycleStatus {
  return (LIFECYCLE_STATUSES as string[]).includes(value);
}

export interface SegmentMember {
  userId: string;
  /** Has a registered phone, so a push notification can reach them. */
  reachable: boolean;
}

/** Every account grouped by lifecycle status (same rule as the users table), computed now. */
export async function listUsersBySegment(): Promise<Record<UserLifecycleStatus, SegmentMember[]>> {
  const [summaries, withTokens] = await Promise.all([
    userAdminRepository.listSummaries(),
    pushTokenRepository.listUserIdsWithTokens(),
  ]);
  const now = new Date();
  const segments = Object.fromEntries(LIFECYCLE_STATUSES.map((s) => [s, [] as SegmentMember[]])) as Record<
    UserLifecycleStatus,
    SegmentMember[]
  >;
  for (const summary of summaries) {
    const status = getUserLifecycleStatus(
      { createdAt: summary.user.createdAt, lastActiveAt: lastActiveAt(summary), tripCount: summary.tripCount },
      now,
    );
    segments[status].push({ userId: summary.user.id, reachable: withTokens.has(summary.user.id) });
  }
  return segments;
}

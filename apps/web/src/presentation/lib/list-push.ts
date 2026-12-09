import "server-only";
import { after } from "next/server";
import type { ShoppingList } from "@smartroute/core/domain/entities/shopping-list";
import type { User } from "@smartroute/core/domain/entities/user";
import { he } from "@smartroute/core/i18n/he";
import { householdRepository, pushTokenRepository } from "@/src/infrastructure/container";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
/** Expo accepts at most 100 messages per request. */
const EXPO_BATCH_SIZE = 100;
/** Android notification channel for join requests and approvals - created by the app (apps/mobile/src/lib/list-push.ts). */
const JOIN_REQUESTS_CHANNEL = "join-requests";

interface ExpoPushTicket {
  status: "ok" | "error";
  details?: { error?: string };
}

/**
 * After a shared list changes, sends its other participants' devices a silent
 * (data-only, no visible notification) push, so their home-screen widget
 * refreshes within seconds even with the app closed - Android otherwise only
 * refreshes widgets every ~30 minutes. The mobile side is
 * apps/mobile/src/lib/list-push.ts. Runs after the response is sent and never
 * fails the request; personal and guest lists have nobody else to notify.
 */
export function notifyListChanged(list: ShoppingList, actorUserId: string | undefined): void {
  if (!list.householdId || !list.shareCode) return;
  const householdId = list.householdId;
  const shareCode = list.shareCode;

  after(async () => {
    try {
      const members = await householdRepository.listMembers(householdId);
      const userIds = new Set(members.filter((m) => m.status === "active").map((m) => m.userId));
      if (list.ownerUserId) userIds.add(list.ownerUserId);
      if (actorUserId) userIds.delete(actorUserId);

      const tokens = await pushTokenRepository.findTokensForUsers([...userIds]);
      // No title/body = a headless background notification: nothing is shown, the
      // app's background task runs instead.
      await sendToTokens(tokens, () => ({ data: { type: "list-changed", shareCode }, _contentAvailable: true }));
    } catch (error) {
      console.error("[list-push] failed to notify list participants", error);
    }
  });
}

/**
 * After someone asks to join a shared list, shows its owner a phone
 * notification; tapping it opens the list's sharing panel, where the request
 * is approved. Runs after the response is sent and never fails the request.
 */
export function notifyJoinRequested(list: ShoppingList, requester: User): void {
  if (!list.householdId || !list.shareCode) return;
  const householdId = list.householdId;
  const shareCode = list.shareCode;
  const listName = list.name ?? he.myList.defaultName();

  after(async () => {
    try {
      // The group's "owner" role also covers legacy ownerless household lists.
      const members = await householdRepository.listMembers(householdId);
      const ownerIds = new Set(
        members.filter((m) => m.role === "owner" && m.status === "active").map((m) => m.userId),
      );
      if (list.ownerUserId) ownerIds.add(list.ownerUserId);
      ownerIds.delete(requester.id);

      const tokens = await pushTokenRepository.findTokensForUsers([...ownerIds]);
      await sendToTokens(tokens, () => ({
        title: he.myList.sharing.joinRequestPush.title,
        body: he.myList.sharing.joinRequestPush.body(requester.displayName, listName),
        data: { type: "join-requested", shareCode },
        channelId: JOIN_REQUESTS_CHANNEL,
        sound: "default",
      }));
    } catch (error) {
      console.error("[list-push] failed to notify the list owner of a join request", error);
    }
  });
}

/**
 * After the owner approves a join request, tells the new member's phone;
 * tapping it opens the list. Runs after the response is sent and never fails
 * the request.
 */
export function notifyJoinApproved(list: ShoppingList, memberUserId: string): void {
  if (!list.shareCode) return;
  const shareCode = list.shareCode;
  const listName = list.name ?? he.myList.defaultName();

  after(async () => {
    try {
      const tokens = await pushTokenRepository.findTokensForUsers([memberUserId]);
      await sendToTokens(tokens, () => ({
        title: he.myList.sharing.joinApprovedPush.title,
        body: he.myList.sharing.joinApprovedPush.body(listName),
        data: { type: "join-approved", shareCode },
        channelId: JOIN_REQUESTS_CHANNEL,
        sound: "default",
      }));
    } catch (error) {
      console.error("[list-push] failed to notify an approved member", error);
    }
  });
}

async function sendToTokens(tokens: string[], message: () => Record<string, unknown>): Promise<void> {
  for (let i = 0; i < tokens.length; i += EXPO_BATCH_SIZE) {
    await sendBatch(tokens.slice(i, i + EXPO_BATCH_SIZE), message);
  }
}

async function sendBatch(tokens: string[], message: () => Record<string, unknown>): Promise<void> {
  const res = await fetch(EXPO_PUSH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    // High priority so Android delivers it promptly instead of batching it
    // until the device next wakes up.
    body: JSON.stringify(tokens.map((to) => ({ to, priority: "high", ...message() }))),
  });
  if (!res.ok) throw new Error(`Expo push HTTP ${res.status}`);

  const { data: tickets } = (await res.json()) as { data: ExpoPushTicket[] };
  const unregistered = tokens.filter((_, i) => tickets[i]?.details?.error === "DeviceNotRegistered");
  await pushTokenRepository.deleteTokens(unregistered);
}

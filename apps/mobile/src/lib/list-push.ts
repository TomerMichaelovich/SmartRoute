import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { Platform } from "react-native";
import { he } from "@smartroute/core/i18n/he";
import { apiFetch } from "@/lib/api";
import { getMyListCode } from "@/lib/my-list-storage";
import { updateMyListWidget } from "@/widgets/refresh-my-list-widget";

/**
 * Instant widget sync for shared lists. When another participant changes a
 * shared list, the server (apps/web's list-push.ts) sends this device a silent
 * data-only push; the background task below then refreshes the home-screen
 * widget - within seconds, even with the app closed, instead of Android's
 * ~30-minute widget refresh. Nothing is shown to the user for those.
 *
 * The visible ones: when someone asks to join a list, its owner gets a "join
 * request" notification (server: notifyJoinRequested) that opens the list's
 * sharing panel; once approved, the requester gets a "you're in" one
 * (notifyJoinApproved) that opens the list. Taps: ListNotificationOpener.
 * The team can also send messages from the admin panel (sendAdminMessage,
 * e.g. to users drifting away); tapping one opens the app and reports the
 * tap (reportAdminNotificationOpened) for the admin's notification log.
 * Android only.
 */
const LIST_PUSH_TASK = "navio-list-changed-push";
/** Must match JOIN_REQUESTS_CHANNEL in apps/web's list-push.ts. */
const JOIN_REQUESTS_CHANNEL = "join-requests";
/** Must match ANNOUNCEMENTS_CHANNEL in apps/web's list-push.ts. */
const ANNOUNCEMENTS_CHANNEL = "announcements";
/** Push types that show a notification; the rest are silent widget refreshes. */
const VISIBLE_TYPES = new Set(["join-requested", "join-approved", "admin-message"]);
const PERMISSION_ASKED_KEY = "navio:notificationPermissionAsked";

export interface ListPushPayload {
  type?: string;
  shareCode?: string;
  /** On "admin-message" pushes: reported back when tapped. */
  notificationId?: string;
}

/** Expo delivers the push's `data` as a JSON string under one of these keys depending on app state. */
export function parsePayload(data: Record<string, unknown>): ListPushPayload {
  for (const key of ["dataString", "body"]) {
    const raw = data[key];
    if (typeof raw !== "string") continue;
    try {
      return JSON.parse(raw) as ListPushPayload;
    } catch {
      // Not JSON - try the next key.
    }
  }
  return data as ListPushPayload;
}

/** Must run at module scope of the entry file (index.tsx), so it's defined when Android starts the app headless. */
export function registerListPushTask(): void {
  if (Platform.OS !== "android") return;
  TaskManager.defineTask<Notifications.NotificationTaskPayload>(LIST_PUSH_TASK, async ({ data }) => {
    if (!data || "actionIdentifier" in data) return;
    const payload = parsePayload(data.data ?? {});
    if (payload.type !== "list-changed") return;
    // Only the list shown on the widget matters; another shared list changing is a no-op.
    if (payload.shareCode && payload.shareCode !== (await getMyListCode())) return;
    await updateMyListWidget();
  });
  Notifications.registerTaskAsync(LIST_PUSH_TASK).catch((error) => {
    console.warn("[list-push] failed to register the background task", error);
  });
}

/**
 * Also called from index.tsx: lets join requests/approvals show while the app
 * is open (Android hides notifications in the foreground by default), and
 * creates the channel they're posted to, so they pop up with sound.
 */
export function registerJoinRequestNotifications(): void {
  if (Platform.OS !== "android") return;
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const show = VISIBLE_TYPES.has(parsePayload(notification.request.content.data ?? {}).type ?? "");
      return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
    },
  });
  Notifications.setNotificationChannelAsync(JOIN_REQUESTS_CHANNEL, {
    name: he.myList.sharing.joinRequestPush.channelName,
    importance: Notifications.AndroidImportance.HIGH,
  }).catch((error) => {
    console.warn("[list-push] failed to create the join-requests channel", error);
  });
  Notifications.setNotificationChannelAsync(ANNOUNCEMENTS_CHANNEL, {
    name: he.announcements.channelName,
    importance: Notifications.AndroidImportance.DEFAULT,
  }).catch((error) => {
    console.warn("[list-push] failed to create the announcements channel", error);
  });
}

/**
 * Asks for permission to show notifications (Android 13+ needs it), so a list
 * owner hears about join requests and a requester hears they were approved. `once` = ask at most once from this call
 * site's context (the home screen), so the app doesn't nag on every visit;
 * Android itself stops showing the prompt after the user declines twice.
 */
export async function requestNotificationPermission({ once = false } = {}): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted || !current.canAskAgain) return;
    if (once) {
      if (await AsyncStorage.getItem(PERMISSION_ASKED_KEY)) return;
      await AsyncStorage.setItem(PERMISSION_ASKED_KEY, "1");
    }
    await Notifications.requestPermissionsAsync();
  } catch (error) {
    console.warn("[list-push] notification permission request failed", error);
  }
}

async function getPushToken(): Promise<string | null> {
  if (Platform.OS !== "android") return null;
  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return data;
  } catch (error) {
    // No Firebase config in this build, or no Play Services - widget sync falls back to polling.
    console.warn("[list-push] no push token", error);
    return null;
  }
}

/** Call once signed in; links this device to the account so shared-list changes reach it. */
export async function registerPushToken(): Promise<void> {
  const token = await getPushToken();
  if (!token) return;
  try {
    await apiFetch("/api/push-tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
  } catch {
    // Retried on the next launch.
  }
}

/** Tells the server an admin notification was tapped, for its "opened" count. Best-effort. */
export async function reportAdminNotificationOpened(notificationId: string): Promise<void> {
  try {
    await apiFetch("/api/admin-notifications/opened", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId }),
    });
  } catch {
    // Only a statistic - not worth retrying.
  }
}

/** Call before signing out, while the session is still valid. */
export async function unregisterPushToken(): Promise<void> {
  const token = await getPushToken();
  if (!token) return;
  try {
    await apiFetch("/api/push-tokens", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
  } catch {
    // Best-effort - the server also drops tokens Expo reports as unregistered.
  }
}

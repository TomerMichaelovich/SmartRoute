import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { parsePayload } from "@/lib/list-push";

/**
 * Tapping a "someone asked to join your list" notification opens that list's
 * sharing panel, where the request is approved. Covers both a running app and
 * one the tap launched. Renders nothing; mounted once in the root layout.
 */
export function JoinRequestNotificationOpener() {
  const router = useRouter();
  const { status } = useAuth();
  const response = Notifications.useLastNotificationResponse();

  useEffect(() => {
    // Wait for the session, so the sharing screen doesn't bounce to login.
    if (!response || status === "loading") return;
    if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const payload = parsePayload(response.notification.request.content.data ?? {});
    if (payload.type !== "join-requested" || !payload.shareCode) return;
    // Handled - don't reopen it on the next render or app start.
    Notifications.clearLastNotificationResponse();
    router.push(`/sharing/${payload.shareCode}`);
  }, [response, status, router]);

  return null;
}

import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { parsePayload } from "@/lib/list-push";
import { setMyListCode } from "@/lib/my-list-storage";
import { refreshMyListWidget } from "@/widgets/refresh-my-list-widget";

/**
 * Opens what a tapped list notification is about:
 * - "someone asked to join your list" -> that list's sharing panel, to approve;
 * - "your request was approved" -> the list itself, now also the one shown on
 *   the home screen and the widget.
 * Covers both a running app and one the tap launched. Renders nothing;
 * mounted once in the root layout.
 */
export function ListNotificationOpener() {
  const router = useRouter();
  const { status } = useAuth();
  const response = Notifications.useLastNotificationResponse();

  useEffect(() => {
    // Wait for the session, so the opened screen doesn't bounce to login.
    if (!response || status === "loading") return;
    if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const { type, shareCode } = parsePayload(response.notification.request.content.data ?? {});
    if (!shareCode || (type !== "join-requested" && type !== "join-approved")) return;
    // Handled - don't reopen it on the next render or app start.
    Notifications.clearLastNotificationResponse();

    if (type === "join-requested") {
      router.push(`/sharing/${shareCode}`);
      return;
    }
    void setMyListCode(shareCode).then(() => refreshMyListWidget());
    router.push(`/my-list/${shareCode}`);
  }, [response, status, router]);

  return null;
}

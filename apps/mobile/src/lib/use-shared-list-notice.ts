import { useCallback, useEffect, useRef, useState } from "react";
import {
  mergeSharedListChanges,
  seenListItems,
  sharedListChanges,
  type SeenListItem,
  type SharedListChanges,
} from "@smartroute/core/application/shopping-list/shared-list-changes";
import type { HouseholdMemberView } from "@smartroute/core/domain/entities/household";
import type { ShoppingList } from "@smartroute/core/domain/entities/shopping-list";
import { he } from "@smartroute/core/i18n/he";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export interface SharedListNotice extends SharedListChanges {
  adderName: string;
  removerName: string;
}

type HeldNotice = SharedListNotice & { shareCode: string };

/**
 * List mode's counterpart of the route's mid-shop popup: feed it each fetched copy of a
 * shared list and it tells the shopper what the other participants added or took off.
 * The screen already shows the new items; there's no route to re-plan, so it's a notice.
 */
export function useSharedListNotice(shareCode: string | null, enabled: boolean) {
  const { user } = useAuth();
  const [held, setHeld] = useState<HeldNotice | null>(null);
  // The list as last seen; null until the first copy, which is the baseline, not news.
  const seen = useRef<Map<string, SeenListItem> | null>(null);
  const members = useRef<HouseholdMemberView[] | null>(null);
  const userId = user?.id ?? null;

  useEffect(() => {
    seen.current = null;
    members.current = null;
  }, [shareCode]);

  // Shown only for the list it's about, and not while the shopper finishes - from then on
  // list changes are their own doing.
  const notice = enabled && held && held.shareCode === shareCode ? held : null;

  const participants = useCallback(async (): Promise<HouseholdMemberView[]> => {
    if (!members.current && shareCode) {
      const res = await apiFetch(`/api/lists/${shareCode}/sharing`).catch(() => null);
      members.current = res?.ok ? ((await res.json()) as { members: HouseholdMemberView[] }).members : [];
    }
    return members.current ?? [];
  }, [shareCode]);

  const observe = useCallback(
    (list: ShoppingList) => {
      if (!shareCode || !enabled) return;
      const previous = seen.current;
      seen.current = seenListItems(list.items, Date.now());
      if (!previous) return;
      const changes = sharedListChanges(previous, list.items, userId);
      if (changes.added.length === 0 && changes.removed.length === 0) return;
      void participants().then((people) => {
        const someone = he.route.sharedUpdate.someone;
        const adderIds = Array.from(new Set(changes.added.map((i) => i.addedByUserId).filter(Boolean)));
        const adder = adderIds.length === 1 ? people.find((m) => m.userId === adderIds[0])?.displayName : undefined;
        // Removals aren't attributed on the list; with a single other participant it can only be them.
        const others = people.filter((m) => m.status === "active" && m.userId !== userId);
        const remover = others.length === 1 ? others[0].displayName : undefined;
        // Changes by two different people in one open notice read as "a participant".
        const combine = (openName: string | undefined, openCount: number, name: string | undefined, count: number) => {
          if (count === 0) return openName ?? someone;
          if (!openName || openCount === 0) return name ?? someone;
          return openName === name ? openName : someone;
        };
        setHeld((prev) => {
          const open = prev && prev.shareCode === shareCode ? prev : null;
          const merged = open ? mergeSharedListChanges(open, changes) : changes;
          if (merged.added.length === 0 && merged.removed.length === 0) return null;
          return {
            ...merged,
            shareCode,
            adderName: combine(open?.adderName, open?.added.length ?? 0, adder, changes.added.length),
            removerName: combine(open?.removerName, open?.removed.length ?? 0, remover, changes.removed.length),
          };
        });
      });
    },
    [shareCode, enabled, userId, participants],
  );

  const dismiss = useCallback(() => setHeld(null), []);

  return { notice, observe, dismiss };
}

import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import {
  localChanges,
  reconcileChecks,
  type ItemCheckState,
} from "@smartroute/core/application/shopping-list/shared-checks";
import type { ShoppingList } from "@smartroute/core/domain/entities/shopping-list";
import { apiFetch } from "@/lib/api";

// Same cadence as the other shared-list syncs.
const POLL_MS = 4000;
/** A change the list still doesn't show after this long is sent again (lost on a weak signal). */
const RESEND_MS = 8000;

interface SharedCheckSyncOptions {
  /** The shared list's code; null for a list nobody else sees (nothing to sync). */
  shareCode: string | null;
  /** False once the shopper finishes - from then on the ticks are theirs alone. */
  enabled: boolean;
  checked: Set<string>;
  notFound: Set<string>;
  setChecked: (update: (prev: Set<string>) => Set<string>) => void;
  setNotFound: (update: (prev: Set<string>) => Set<string>) => void;
  /** Fetch the list here every few seconds; off where another watcher already does and calls `reconcile`. */
  poll?: boolean;
  /** Each fetched copy of the list, for screens that also show its items. */
  onList?: (list: ShoppingList) => void;
}

/**
 * Mirrors a shopping screen's ticks (taken / not found) onto a shared list, so the
 * other participants see the progress, and brings in ticks made by someone else
 * shopping the same list. The screen keeps its own sets (and device storage) as
 * before; this only sends its changes and merges the list's.
 */
export function useSharedCheckSync({
  shareCode,
  enabled,
  checked,
  notFound,
  setChecked,
  setNotFound,
  poll = false,
  onList,
}: SharedCheckSyncOptions) {
  const active = Boolean(shareCode) && enabled;
  // What the list showed per item at the last fetch, and this device's changes on their way.
  const known = useRef(new Map<string, ItemCheckState>());
  const pending = useRef(new Map<string, ItemCheckState>());
  const sentAt = useRef(new Map<string, number>());
  const synced = useRef(false);
  const checkedRef = useRef(checked);
  const notFoundRef = useRef(notFound);
  const onListRef = useRef(onList);
  useEffect(() => {
    checkedRef.current = checked;
    notFoundRef.current = notFound;
    onListRef.current = onList;
  }, [checked, notFound, onList]);

  // A different list (or screen instance) starts over.
  useEffect(() => {
    known.current = new Map();
    pending.current = new Map();
    sentAt.current = new Map();
    synced.current = false;
  }, [shareCode]);

  const send = useCallback(
    (itemId: string, state: ItemCheckState) => {
      if (!shareCode) return;
      sentAt.current.set(itemId, Date.now());
      apiFetch(`/api/lists/${shareCode}/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state),
      }).catch(() => {
        // Offline in the aisle: still pending, sent again after the next fetch.
      });
    },
    [shareCode],
  );

  // The shopper's own taps: send what changed since the list was last seen.
  useEffect(() => {
    if (!active || !synced.current) return;
    for (const [itemId, state] of localChanges(known.current, pending.current, checked, notFound)) {
      pending.current.set(itemId, state);
      send(itemId, state);
    }
  }, [active, checked, notFound, send]);

  const reconcile = useCallback(
    (list: ShoppingList) => {
      if (!active) return;
      const snapChecked = checkedRef.current;
      const snapNotFound = notFoundRef.current;
      const initial = !synced.current;
      const result = reconcileChecks({
        items: list.items,
        checked: snapChecked,
        notFound: snapNotFound,
        pending: pending.current,
        initial,
        nowMs: Date.now(),
      });
      known.current = result.known;
      pending.current = result.pending;
      synced.current = true;
      const now = Date.now();
      for (const [itemId, state] of result.toSend) {
        if (initial || now - (sentAt.current.get(itemId) ?? 0) >= RESEND_MS) send(itemId, state);
      }
      if (result.changed) {
        // Only over the sets this merge started from: a tap in the meantime wins, and
        // the next fetch merges again.
        setChecked((prev) => (prev === snapChecked ? result.checked : prev));
        setNotFound((prev) => (prev === snapNotFound ? result.notFound : prev));
      }
    },
    [active, send, setChecked, setNotFound],
  );

  useEffect(() => {
    if (!poll || !active) return;
    let cancelled = false;
    async function tick() {
      if (AppState.currentState !== "active") return;
      try {
        const res = await apiFetch(`/api/lists/${shareCode}`);
        if (!res.ok || cancelled) return;
        const { list }: { list: ShoppingList } = await res.json();
        if (cancelled) return;
        onListRef.current?.(list);
        reconcile(list);
      } catch {
        // Best-effort - the next tick retries.
      }
    }
    void tick();
    const interval = setInterval(() => void tick(), POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [poll, active, shareCode, reconcile]);

  return { reconcile };
}

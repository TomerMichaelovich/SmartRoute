import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { MapNode } from "@smartroute/core/domain/entities/map-node";
import type { Route } from "@smartroute/core/domain/entities/route";
import type { ShoppingList } from "@smartroute/core/domain/entities/shopping-list";
import type { Store } from "@smartroute/core/domain/entities/store";
import { he } from "@smartroute/core/i18n/he";
import { shopperDepartmentName } from "@smartroute/core/map/department-name";
import { apiFetch, resolveAssetUrl } from "@/lib/api";
import { Button } from "@/components/Button";
import { Checklist, type ChecklistStopView } from "@/components/Checklist";
import { ChecklistItem } from "@/components/ChecklistItem";
import { ProgressBar } from "@/components/ProgressBar";
import { SharedListUpdateModal } from "@/components/SharedListUpdateModal";
import { MapExpandButton, StoreMap } from "@/components/StoreMap";
import { COLORS } from "@/constants/colors";
import { FONTS } from "@/constants/fonts";
import { clearMyListCode, getMyListCode } from "@/lib/my-list-storage";
import { loadCheckedItemIds, saveCheckedItemIds } from "@/lib/route-storage";
import { routeToOtherPlace } from "@/lib/route-to-other-place";
import { useSharedCheckSync } from "@/lib/use-shared-check-sync";
import { useSharedListUpdates } from "@/lib/use-shared-list-updates";
import { refreshMyListWidget } from "@/widgets/refresh-my-list-widget";

interface RoutePayload {
  route: Route;
  store: Store;
  nodes: MapNode[];
  mapImageUrl: string;
  stopViews: ChecklistStopView[];
  /** The items left out of the route (department absent when unknown). Absent from older servers. */
  unresolvedItems?: { id: string; displayName: string; chosen?: string; imageUrl?: string; department?: string }[];
}

// Enough to choose from without pushing the checklist off the screen.
const MAX_OTHER_PLACE_ROWS = 3;

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: RoutePayload };

/**
 * RN port of the web's RouteView.tsx. Not ported: analytics (route_started/route_abandoned/
 * item_checked/item_not_found events - see useAnalytics.ts) and promotions display, both
 * separate deferred phases. The checked/not-found state itself and the map's progressive
 * route reveal (only the next unchecked stop's leg is drawn) work the same as web.
 */
export default function RouteScreen() {
  const { routeId } = useLocalSearchParams<{ routeId: string }>();
  const router = useRouter();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [checkedItemIds, setCheckedItemIds] = useState<Set<string>>(new Set());
  const [notFoundItemIds, setNotFoundItemIds] = useState<Set<string>>(new Set());
  // Which route's ticks have been loaded - saving waits for the current one, so moving to a
  // re-planned route (shared-list additions) never writes the old route's ticks over it.
  const [hydratedRouteId, setHydratedRouteId] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  // Set once "finish" is tapped and never cleared: finishing a pinned list removes the bought
  // items on the server, which the shared-list watcher must not report as someone's removal.
  const [finished, setFinished] = useState(false);
  const [mapExpanded, setMapExpanded] = useState(false);
  // The "take me there" being re-planned ("itemId:nodeId").
  const [movingTo, setMovingTo] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await apiFetch(`/api/routes/${routeId}`);
        if (!res.ok) {
          if (!cancelled) setState({ status: "error", message: `HTTP ${res.status}` });
          return;
        }
        const data: RoutePayload = await res.json();
        if (cancelled) return;
        setState({ status: "ready", data });
        const checked = await loadCheckedItemIds(routeId);
        if (!cancelled) {
          setCheckedItemIds(checked);
          setHydratedRouteId(routeId);
        }
      } catch (err) {
        if (!cancelled) {
          setState({ status: "error", message: err instanceof Error ? err.message : "Unknown error" });
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [routeId]);

  useEffect(() => {
    if (hydratedRouteId !== routeId) return;
    saveCheckedItemIds(routeId, checkedItemIds);
  }, [checkedItemIds, hydratedRouteId, routeId]);

  const stopViews = state.status === "ready" ? state.data.stopViews : [];
  // The shared-list watcher's fetches also feed the progress sync below (one poll, not two).
  const reconcileRef = useRef<((list: ShoppingList) => void) | null>(null);
  const onSharedList = useCallback((list: ShoppingList) => reconcileRef.current?.(list), []);
  const sharedUpdates = useSharedListUpdates(
    state.status === "ready" ? state.data.route : null,
    state.status === "ready" ? state.data.store.id : null,
    checkedItemIds,
    !finished,
    onSharedList,
  );
  // On a shared list, the ticks go to the list too: the other participants see what's been
  // taken, and someone shopping the same list at the same time sees this shopper's ticks.
  const { reconcile } = useSharedCheckSync({
    shareCode: sharedUpdates.shareCode,
    enabled: !finished && hydratedRouteId === routeId,
    checked: checkedItemIds,
    notFound: notFoundItemIds,
    setChecked: setCheckedItemIds,
    setNotFound: setNotFoundItemIds,
  });
  useEffect(() => {
    reconcileRef.current = reconcile;
  }, [reconcile]);

  const unresolvedItems = useMemo(
    () => (state.status === "ready" ? (state.data.unresolvedItems ?? []) : []),
    [state],
  );
  // The items the map couldn't place, grouped by department like the list-mode screen:
  // alphabetical, with the catch-all group last.
  const unresolvedGroups = useMemo(() => {
    const byDepartment = new Map<string, typeof unresolvedItems>();
    for (const item of unresolvedItems) {
      const department = item.department || he.listMode.otherDepartment;
      byDepartment.set(department, [...(byDepartment.get(department) ?? []), item]);
    }
    return [...byDepartment].sort(([a], [b]) => {
      if (a === he.listMode.otherDepartment) return 1;
      if (b === he.listMode.otherDepartment) return -1;
      return a.localeCompare(b, "he");
    });
  }, [unresolvedItems]);

  // The items off the map still count: they're on the list, to tick off wherever they turn up.
  const allItemIds = useMemo(
    () => [...stopViews.flatMap((s) => s.items.map((item) => item.id)), ...unresolvedItems.map((item) => item.id)],
    [stopViews, unresolvedItems],
  );
  const totalItems = allItemIds.length;
  const checkedCount = useMemo(
    () => allItemIds.filter((id) => checkedItemIds.has(id)).length,
    [allItemIds, checkedItemIds],
  );
  const progress = totalItems === 0 ? 1 : checkedCount / totalItems;
  const allDone = totalItems > 0 && checkedCount === totalItems;

  const checkedStopOrders = useMemo(() => {
    const set = new Set<number>();
    for (const { stop, items } of stopViews) {
      if (items.length > 0 && items.every((item) => checkedItemIds.has(item.id))) {
        set.add(stop.order);
      }
    }
    return set;
  }, [stopViews, checkedItemIds]);

  const nextStop = useMemo(
    () => stopViews.find(({ stop }) => !checkedStopOrders.has(stop.order))?.stop,
    [stopViews, checkedStopOrders],
  );
  const lastCheckedStop = useMemo(() => {
    const lastCheckedItemId = Array.from(checkedItemIds).at(-1);
    if (!lastCheckedItemId) return undefined;
    return stopViews.find(({ items }) => items.some((item) => item.id === lastCheckedItemId))?.stop;
  }, [stopViews, checkedItemIds]);
  // On the map a stop is named after the first item still needed there ("שימורי תירס"
  // rather than "שימורים"), moving on to the next item as they're ticked off. The rest of its
  // shelf is lit only while something standing there too is still needed.
  const mapStops = useMemo(() => {
    if (state.status !== "ready") return [];
    const itemsByOrder = new Map(stopViews.map(({ stop, items }) => [stop.order, items]));
    return state.data.route.stops.map((stop) => {
      const items = itemsByOrder.get(stop.order) ?? [];
      const firstNeeded = items.find((item) => !checkedItemIds.has(item.id)) ?? items[0];
      const shelfNodeIds = (stop.shelfAt ?? []).flatMap((s) => (checkedItemIds.has(s.itemId) ? [] : s.nodeIds));
      return { ...stop, shelfNodeIds: [...new Set(shelfNodeIds)], ...(firstNeeded ? { label: firstNeeded.displayName } : {}) };
    });
  }, [state, stopViews, checkedItemIds]);
  // Where else what's still needed at the next stop can be found: one row per item and place.
  const otherPlaceRows = useMemo(() => {
    if (!nextStop?.alsoAt || state.status !== "ready") return [];
    const items = stopViews.find(({ stop }) => stop.order === nextStop.order)?.items ?? [];
    const nameOf = new Map(items.map((item) => [item.id, item.displayName]));
    const locationOf = new Map(state.data.nodes.map((n) => [n.id, shopperDepartmentName(n.label)]));
    return nextStop.alsoAt.flatMap(({ itemId, nodeIds, places }) => {
      const name = nameOf.get(itemId);
      if (!name || checkedItemIds.has(itemId)) return [];
      const known: { nodeId: string; productId?: string; label?: string }[] = places ?? nodeIds.map((nodeId) => ({ nodeId }));
      return known.map((place) => ({ ...place, itemId, name, location: locationOf.get(place.nodeId) ?? "" }));
    });
  }, [state, nextStop, stopViews, checkedItemIds]);
  // On the map, by area, short: what sets it apart when it's for one item ("שישיות כאן"), else "גם כאן".
  const otherPlaces = useMemo(() => {
    const byNode = new Map<string, typeof otherPlaceRows>();
    for (const row of otherPlaceRows) byNode.set(row.nodeId, [...(byNode.get(row.nodeId) ?? []), row]);
    return [...byNode].map(([nodeId, rows]) => ({
      nodeId,
      label: rows.length === 1 && rows[0].label ? he.route.placeHere(rows[0].label) : he.route.alsoHere,
    }));
  }, [otherPlaceRows]);
  // Under the map: one thin line per item, a button per place.
  const otherPlaceItems = useMemo(() => {
    const byItem = new Map<string, typeof otherPlaceRows>();
    for (const row of otherPlaceRows) byItem.set(row.itemId, [...(byItem.get(row.itemId) ?? []), row]);
    return [...byItem.values()];
  }, [otherPlaceRows]);
  const displayPathNodeIds =
    state.status === "ready"
      ? (nextStop?.pathFromPrevious ?? lastCheckedStop?.pathToCheckout ?? state.data.route.checkoutPathNodeIds)
      : [];

  function toggleItem(itemId: string) {
    setCheckedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  }

  async function goToOtherPlace(row: (typeof otherPlaceRows)[number]) {
    if (state.status !== "ready" || !row.productId || movingTo) return;
    setMovingTo(`${row.itemId}:${row.nodeId}`);
    try {
      const newRouteId = await routeToOtherPlace({
        route: state.data.route,
        storeId: state.data.store.id,
        checkedItemIds,
        itemId: row.itemId,
        productId: row.productId,
        nodeId: row.nodeId,
      });
      router.replace(`/route/${newRouteId}`);
    } catch {
      Alert.alert(he.common.error);
    } finally {
      setMovingTo(null);
    }
  }

  function toggleNotFound(itemId: string) {
    const nowNotFound = !notFoundItemIds.has(itemId);
    setNotFoundItemIds((prev) => {
      const next = new Set(prev);
      if (nowNotFound) next.add(itemId);
      else next.delete(itemId);
      return next;
    });
    if (nowNotFound) setCheckedItemIds((prev) => new Set(prev).add(itemId));
  }

  // Records the trip in the shopper's history (server no-ops with 204 for
  // guests and lists that aren't theirs). Best-effort: a failed save still
  // lets them finish, it just doesn't claim anything was saved.
  async function handleFinish() {
    setFinished(true);
    setFinishing(true);
    let saved = false;
    try {
      // Not-found items are also in checkedItemIds (so they count as done) -
      // keep them out of "collected".
      const collectedItemIds = Array.from(checkedItemIds).filter((id) => !notFoundItemIds.has(id));
      const res = await apiFetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ routeId, collectedItemIds, notFoundItemIds: Array.from(notFoundItemIds) }),
      });
      saved = res.status === 200 || res.status === 201;
    } catch {
      // Offline or server error - finish without history.
    }
    await forgetFinishedHomeList();
    setFinishing(false);

    const goHome = { text: he.route.finishedOk, onPress: () => router.replace("/") };
    Alert.alert(
      he.route.finishedTitle,
      saved ? he.route.finishedSavedBody : he.route.finishedBody,
      saved
        ? [{ text: he.route.finishedViewHistory, onPress: () => router.replace("/history") }, goHome]
        : [goHome],
    );
  }

  // A finished list shouldn't stay on the home screen / Android widget. The
  // server already deactivates a logged-in owner's list in /api/trips; this
  // drops the locally-held code (the guest's home list, and the widget's
  // source for everyone) - but only if it's the list just shopped with.
  async function forgetFinishedHomeList() {
    if (state.status !== "ready") return;
    const code = await getMyListCode();
    if (!code) return;
    try {
      const res = await apiFetch(`/api/lists/${code}`);
      if (!res.ok) return;
      const { list }: { list: { id: string; isPinned?: boolean } } = await res.json();
      // A pinned list stays on the home screen (the server only clears what was bought).
      if (list.id !== state.data.route.shoppingListId || list.isPinned) return;
      await clearMyListCode();
      refreshMyListWidget();
    } catch {
      // Best-effort - worst case the list stays on the home screen.
    }
  }

  if (state.status === "loading") {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  if (state.status === "error") {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Failed to load route {routeId}: {state.message}</Text>
      </View>
    );
  }

  const { route, store, nodes, mapImageUrl } = state.data;

  // Full-screen map: just the store name, progress and the map - the expand
  // button beside the store name brings the list back.
  return (
    <View style={styles.screen}>
      <View style={[styles.top, mapExpanded && styles.topExpanded]}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{store.name}</Text>
          <MapExpandButton expanded={mapExpanded} onPress={() => setMapExpanded((v) => !v)} />
        </View>
        <ProgressBar value={progress} />
        <Text style={styles.progressText}>{he.route.progress(checkedCount, totalItems)}</Text>

        <StoreMap
          mapWidth={store.mapWidth}
          mapHeight={store.mapHeight}
          mapImageUrl={mapImageUrl ? resolveAssetUrl(mapImageUrl) : undefined}
          nodes={nodes}
          pathNodeIds={displayPathNodeIds}
          stops={mapStops}
          checkedStopOrders={checkedStopOrders}
          otherPlaces={otherPlaces}
          footstepScale={store.footstepScale}
          expanded={mapExpanded}
        />

        {/* Under the map, so it's there in full-screen too: "קולה גם ב: [שישיות · מארזי שתייה ←]". */}
        {otherPlaceItems.slice(0, MAX_OTHER_PLACE_ROWS).map((rows) => (
          <View key={rows[0].itemId} style={styles.otherPlaces}>
            <Text style={styles.otherPlacesLead} numberOfLines={1}>
              {he.route.otherPlacesLead(rows[0].name)}
            </Text>
            {rows.map((row) => {
              const text = he.route.otherPlaceButton(row.label, row.location);
              if (!row.productId) {
                return (
                  <Text key={row.nodeId} style={styles.otherPlacesLead}>
                    {text}
                  </Text>
                );
              }
              const moving = movingTo === `${row.itemId}:${row.nodeId}`;
              return (
                <Pressable
                  key={row.nodeId}
                  onPress={() => void goToOtherPlace(row)}
                  disabled={movingTo !== null}
                  hitSlop={6}
                  style={[styles.otherPlaceButton, movingTo !== null && !moving && styles.otherPlaceButtonBusy]}
                  accessibilityRole="button"
                  accessibilityLabel={he.route.takeMeTo(text)}
                >
                  <Text style={styles.otherPlaceButtonText} numberOfLines={1}>
                    {moving ? he.common.loading : `${text} ←`}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.bottom} style={mapExpanded && styles.hidden}>
        <Checklist
          stopViews={stopViews}
          checkedItemIds={checkedItemIds}
          notFoundItemIds={notFoundItemIds}
          onToggleItem={toggleItem}
          onNotFoundItem={toggleNotFound}
        />

        {unresolvedGroups.length > 0 && (
          <View style={styles.unresolved}>
            <Text style={styles.unresolvedTitle}>{he.route.unresolvedTitle}</Text>
            {unresolvedGroups.map(([department, items]) => (
              <View key={department} style={styles.unresolvedGroup}>
                <Text style={styles.unresolvedDepartment}>{department}</Text>
                <View style={styles.unresolvedCard}>
                  {items.map((item) => (
                    <ChecklistItem
                      key={item.id}
                      id={item.id}
                      displayName={item.displayName}
                      subtitle={item.chosen}
                      imageUrl={item.imageUrl}
                      checked={checkedItemIds.has(item.id)}
                      notFound={notFoundItemIds.has(item.id)}
                      onToggle={toggleItem}
                      onNotFound={toggleNotFound}
                    />
                  ))}
                </View>
              </View>
            ))}
          </View>
        )}

        <Button variant={allDone ? "primary" : "secondary"} fullWidth onPress={handleFinish} disabled={finishing}>
          {finishing ? he.common.loading : he.route.finishShopping}
        </Button>
      </ScrollView>

      <SharedListUpdateModal
        visible={sharedUpdates.pending !== null}
        adderName={sharedUpdates.pending?.adderName ?? ""}
        removerName={sharedUpdates.pending?.removerName ?? ""}
        additions={sharedUpdates.pending?.additions ?? []}
        removals={sharedUpdates.pending?.removals ?? []}
        busy={sharedUpdates.busy}
        onChoose={sharedUpdates.choose}
        onConfirm={sharedUpdates.confirm}
        onLater={sharedUpdates.later}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  errorText: {
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.neutral600,
  },
  screen: {
    flex: 1,
    backgroundColor: COLORS.neutral50,
  },
  top: {
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 16,
    paddingBottom: 12,
  },
  topExpanded: {
    flex: 1,
  },
  hidden: {
    display: "none",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  title: {
    flex: 1,
    fontSize: 20,
    fontFamily: FONTS.bold,
    color: COLORS.neutral900,
  },
  progressText: {
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.neutral500,
  },
  otherPlaces: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 4,
  },
  otherPlacesLead: {
    fontSize: 13,
    fontFamily: FONTS.medium,
    color: COLORS.neutral600,
  },
  otherPlaceButton: {
    borderRadius: 999,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: COLORS.cyan500,
    backgroundColor: COLORS.cyan50,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  otherPlaceButtonBusy: {
    opacity: 0.5,
  },
  otherPlaceButtonText: {
    fontSize: 13,
    fontFamily: FONTS.semiBold,
    color: COLORS.cyan700,
  },
  bottom: {
    gap: 16,
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  unresolved: {
    gap: 10,
  },
  unresolvedTitle: {
    fontSize: 15,
    fontFamily: FONTS.semiBold,
    color: COLORS.neutral900,
    paddingHorizontal: 4,
  },
  unresolvedGroup: {
    gap: 6,
  },
  unresolvedDepartment: {
    fontSize: 13,
    fontFamily: FONTS.semiBold,
    color: COLORS.neutral500,
    paddingHorizontal: 4,
  },
  unresolvedCard: {
    borderRadius: 14,
    backgroundColor: COLORS.white,
    paddingHorizontal: 12,
    paddingVertical: 2,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
});

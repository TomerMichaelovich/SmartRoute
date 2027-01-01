import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, AppState, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { itemDisplay } from "@smartroute/core/application/shopping-list/item-display";
import { normalizeHebrewText } from "@smartroute/core/application/classification/normalize-hebrew-text";
import { resolveBeforeBranch } from "@smartroute/core/application/classification/resolve-before-branch";
import type { LineKind } from "@smartroute/core/application/routing/product-kind";
import { findDuplicateLine, splitDuplicateLines } from "@smartroute/core/application/shopping-list/duplicate-line";
import { normalizeShareCode } from "@smartroute/core/application/shopping-list/generate-share-code";
import { listItemCheckState, listProgress } from "@smartroute/core/application/shopping-list/shared-checks";
import type { Product } from "@smartroute/core/domain/entities/product";
import type { ShoppingList } from "@smartroute/core/domain/entities/shopping-list";
import { he } from "@smartroute/core/i18n/he";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/Button";
import { ProgressBar } from "@/components/ProgressBar";
import { PhotoListModal, type PhotoListStage } from "@/components/PhotoListModal";
import { useDuplicateConfirm } from "@/components/DuplicateItemModal";
import { RenameListModal } from "@/components/RenameListModal";
import { ReorderableChips } from "@/components/ReorderableChips";
import { COLORS } from "@/constants/colors";
import { FONTS } from "@/constants/fonts";
import { CATEGORY_ICON, COLLAPSED_ITEM_COUNT } from "@/lib/list-widget-shared";
import { requestNotificationPermission } from "@/lib/list-push";
import { ListPhotoError, pickListPhoto, recognizeListPhoto } from "@/lib/list-photo";
import { clearMyListCode, getListOrder, getMyListCode, setListOrder, setMyListCode } from "@/lib/my-list-storage";
import { useLineKinds } from "@/lib/use-line-kinds";
import { refreshMyListWidget } from "@/widgets/refresh-my-list-widget";

function MoreIcon() {
  return (
    <Svg viewBox="0 0 24 24" width={20} height={20} fill={COLORS.neutral500}>
      <Circle cx={5} cy={12} r={1.75} />
      <Circle cx={12} cy={12} r={1.75} />
      <Circle cx={19} cy={12} r={1.75} />
    </Svg>
  );
}

function MicIcon() {
  return (
    <Svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke={COLORS.cyan700} strokeWidth={2}>
      <Path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3Z" strokeLinejoin="round" />
      <Path d="M6 11a6 6 0 0 0 12 0M12 17v3" strokeLinecap="round" />
    </Svg>
  );
}

function RemoveIcon() {
  return (
    <Svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke={COLORS.neutral500} strokeWidth={2.2}>
      <Path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
    </Svg>
  );
}

function CheckIcon() {
  return (
    <Svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke={COLORS.white} strokeWidth={2.6}>
      <Path d="M5 12.5l4.2 4.2L19 7" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function CameraIcon() {
  return (
    <Svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke={COLORS.cyan700} strokeWidth={2}>
      <Path
        d="M4 8a2 2 0 0 1 2-2h1.5l1-1.5h7l1 1.5H18a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"
        strokeLinejoin="round"
      />
      <Circle cx={12} cy={13} r={3.5} />
    </Svg>
  );
}

/** A pinned list - the same glyph on the list chips and the card's pin toggle. */
function PinIcon({ color, size = 17 }: { color: string; size?: number }) {
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size} fill={color}>
      <Path d="M16 9V4h1a1 1 0 0 0 0-2H7a1 1 0 0 0 0 2h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z" />
    </Svg>
  );
}

/** A list shared with other people. */
function PeopleIcon({ color, size = 18 }: { color: string; size?: number }) {
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth={2}>
      <Circle cx={9} cy={8} r={3.5} />
      <Path d="M2.5 20a6.5 6.5 0 0 1 13 0" strokeLinecap="round" />
      <Path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6" strokeLinecap="round" />
    </Svg>
  );
}

interface ListSharingSummary {
  role: "owner" | "member";
  memberCount: number;
  pendingCount: number;
}

const OWN_UNSHARED: ListSharingSummary = { role: "owner", memberCount: 1, pendingCount: 0 };

// Same cadence as the list editor's shared-list sync.
const SHARED_POLL_MS = 4000;

interface MineResponse {
  lists?: ShoppingList[];
  list: ShoppingList | null;
  sharing?: Record<string, ListSharingSummary>;
  /** The user's own join requests not yet approved. */
  awaitingApproval?: number;
}

/** What the home screen shows of the account's lists - a change means someone edited something. */
function mineSignature(data: MineResponse): string {
  const lists = (data.lists ?? []).map((l) => `${l.id}:${l.updatedAt}:${l.name ?? ""}:${l.isPinned ? 1 : 0}`).sort();
  return JSON.stringify([lists, data.sharing ?? {}, data.awaitingApproval ?? 0]);
}

// Invite codes (household/join links) are 8 characters; list share codes are 6.
const INVITE_CODE_LENGTH = 8;

function listDisplayName(list: ShoppingList): string {
  return list.name ?? he.myList.defaultName();
}

/**
 * The home screen's list area. One primary action per state:
 * - no list yet: create one;
 * - a list is selected: go shopping with it (adding products is the lighter,
 *   input-styled row above the items).
 * Account holders may keep several open lists (a weekly shop, a party list...)
 * and switch between them with the chips row - their own and the ones shared
 * with them; the card's participants button opens each list's sharing panel.
 * Guests have a single list.
 * The selected list is also what the Android home-screen widget shows.
 */
export function HomeListWidget({
  loggedIn = false,
  onHasListChange,
}: {
  loggedIn?: boolean;
  onHasListChange?: (hasList: boolean) => void;
}) {
  const router = useRouter();
  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [showCodeInput, setShowCodeInput] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [sharing, setSharing] = useState<Record<string, ListSharingSummary>>({});
  const [awaitingApproval, setAwaitingApproval] = useState(0);
  const [addText, setAddText] = useState("");
  const { confirm: confirmDuplicate, modal: duplicateModal } = useDuplicateConfirm();
  const addTextKinds = useLineKinds(addText);
  const [photoStage, setPhotoStage] = useState<PhotoListStage | null>(null);
  const [photoText, setPhotoText] = useState("");
  const [photoAdding, setPhotoAdding] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const lastMineSignature = useRef("");

  // In the order the user dragged them into; lists they haven't placed yet
  // (new ones) follow - pinned first, then oldest first - so chips keep their
  // place instead of jumping around every time a list is edited. Keeps the
  // stored selection while it's still open.
  const applyMine = useCallback(async (data: MineResponse, storedCode: string | null) => {
    const savedOrder = await getListOrder();
    const rank = (l: ShoppingList) => {
      const i = savedOrder.indexOf(l.id);
      return i === -1 ? Number.MAX_SAFE_INTEGER : i;
    };
    const open = (data.lists ?? (data.list ? [data.list] : [])).sort(
      (a, b) =>
        rank(a) - rank(b) ||
        Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)) ||
        a.createdAt.localeCompare(b.createdAt),
    );
    const selected =
      open.find((l) => l.shareCode === storedCode) ??
      [...open].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    lastMineSignature.current = mineSignature(data);
    setLists(open);
    setSharing(data.sharing ?? {});
    setAwaitingApproval(data.awaitingApproval ?? 0);
    setSelectedCode(selected?.shareCode ?? null);
    if (selected?.shareCode && selected.shareCode !== storedCode) {
      await setMyListCode(selected.shareCode);
    }
  }, []);

  // Logged in: the account's open lists are authoritative (works across
  // devices); the locally-held shareCode only remembers which one is
  // selected. Guests: the locally-held shareCode is their one list.
  const loadLists = useCallback(async () => {
    const storedCode = await getMyListCode();

    if (loggedIn) {
      try {
        const res = await apiFetch("/api/lists/mine");
        if (res.ok) await applyMine(await res.json(), storedCode);
      } catch {
        // Best-effort - the empty state shows if this fails.
      }
      setChecked(true);
      refreshMyListWidget();
      return;
    }

    if (!storedCode) {
      setLists([]);
      setSelectedCode(null);
    } else {
      try {
        const res = await apiFetch(`/api/lists/${storedCode}`);
        if (res.ok) {
          const data: { list: ShoppingList } = await res.json();
          setLists([data.list]);
          setSelectedCode(storedCode);
        } else {
          await clearMyListCode();
          setLists([]);
          setSelectedCode(null);
        }
      } catch {
        // Best-effort - the widget just won't show if this fails.
      }
    }
    setChecked(true);
    // Android only redraws the home-screen widget when asked, so sync it on
    // every visit - picks up renames/edits made elsewhere and app updates.
    refreshMyListWidget();
  }, [loggedIn, applyMine]);

  // Start from a blank slate when the login state flips (a different user's
  // lists must not linger)...
  useEffect(() => {
    setChecked(false);
    setLists([]);
    setSelectedCode(null);
  }, [loggedIn]);

  // ...and reload whenever the home screen comes back into focus, so a list
  // created, edited or finished on another screen shows up without a restart.
  useFocusEffect(
    useCallback(() => {
      loadLists();
    }, [loadLists]),
  );

  const selected = lists.find((l) => l.shareCode === selectedCode) ?? null;

  // While the home screen is open, pick up other participants' edits to
  // shared lists (and new join requests) within seconds. Only when some list
  // is shared - nobody else can change a private list - or while the user's
  // own join request awaits approval, so the list appears once it's approved.
  const hasShared = loggedIn && (lists.some((l) => l.householdId) || awaitingApproval > 0);
  useFocusEffect(
    useCallback(() => {
      if (!hasShared) return;
      const interval = setInterval(async () => {
        if (AppState.currentState !== "active") return;
        try {
          const res = await apiFetch("/api/lists/mine");
          if (!res.ok) return;
          const data: MineResponse = await res.json();
          if (mineSignature(data) === lastMineSignature.current) return;
          await applyMine(data, await getMyListCode());
          refreshMyListWidget();
        } catch {
          // Best-effort background sync - the next tick retries.
        }
      }, SHARED_POLL_MS);
      return () => clearInterval(interval);
    }, [hasShared, applyMine]),
  );

  // "Now" for telling a shopping trip's ticks from an earlier trip's (hours apart), kept in
  // state so rendering stays pure; a minute's precision is plenty.
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  // Owners of lists that were already shared before join-request
  // notifications existed: ask once for the permission to show them.
  const ownsSharedList =
    loggedIn && Object.values(sharing).some((s) => s.role === "owner" && (s.memberCount > 1 || s.pendingCount > 0));
  useEffect(() => {
    if (ownsSharedList) void requestNotificationPermission({ once: true });
  }, [ownsSharedList]);

  useEffect(() => {
    if (checked) onHasListChange?.(Boolean(selected));
  }, [checked, selected, onHasListChange]);

  // Needed only for each item's icon/name (matched product's category + canonicalName) -
  // same catalog fetch my-list/[code].tsx and household/list.tsx already do.
  useEffect(() => {
    const listId = selected?.id;
    if (!listId) {
      setProducts([]);
      return;
    }
    let cancelled = false;
    apiFetch(`/api/shopping-lists/${listId}?scope=catalog`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { products: Product[] } | null) => {
        if (!cancelled && data) setProducts(data.products);
      })
      .catch(() => {
        // Best-effort - items just fall back to their raw text/generic icon.
      });
    return () => {
      cancelled = true;
    };
  }, [selected?.id]);

  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  function patchList(code: string, patch: (list: ShoppingList) => ShoppingList | null) {
    setLists((prev) =>
      prev.flatMap((l) => {
        if (l.shareCode !== code) return [l];
        const next = patch(l);
        return next ? [next] : [];
      }),
    );
  }

  function handleOpenByCode() {
    const normalized = normalizeShareCode(codeInput);
    if (!normalized) return;
    if (normalized.length === INVITE_CODE_LENGTH) {
      router.push({ pathname: "/household/join", params: { code: normalized } });
    } else {
      router.push(`/my-list/${normalized}`);
    }
  }

  function handleReorder(ids: string[]) {
    setLists((prev) => ids.map((id) => prev.find((l) => l.id === id)).filter((l): l is ShoppingList => l !== undefined));
    void setListOrder(ids);
  }

  async function selectList(list: ShoppingList) {
    if (!list.shareCode || list.shareCode === selectedCode) return;
    setSelectedCode(list.shareCode);
    setExpanded(false);
    await setMyListCode(list.shareCode);
    refreshMyListWidget();
  }

  function openFullList() {
    if (selected?.shareCode) router.push(`/my-list/${selected.shareCode}`);
  }

  // The line goes in exactly as typed - no "did you mean...?" in between.
  function handleSubmitAdd() {
    const rawText = addText.trim();
    if (!rawText || !selected?.shareCode) return;
    void addItem(rawText);
  }

  // Adds straight from the home card. The item shows at once (unclassified,
  // so by its typed text) and is swapped for the server's classified copy;
  // the keyboard stays up for the next one.
  async function addItem(rawText: string, kind?: LineKind) {
    const shareCode = selected?.shareCode;
    if (!shareCode) return;
    // Already on the list: say so, and add only on "הוסף בכל זאת" - otherwise the text
    // stays, in case they meant something more specific.
    const existing = findDuplicateLine(rawText, selected.items, kind?.label);
    if (existing && !(await confirmDuplicate([existing.rawText]))) return;
    setAddText("");
    setExpanded(true);
    const tempId = `pending-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const isOtherPending = (id: string) => id.startsWith("pending-") && id !== tempId;
    const chosenKind = kind ? { groups: kind.groups, form: kind.form, label: kind.label } : undefined;
    const pendingItem = {
      id: tempId,
      rawText,
      ...(chosenKind
        ? { kindChoice: { ...chosenKind, text: normalizeHebrewText(rawText), chosenAt: new Date().toISOString() } }
        : {}),
    };
    patchList(shareCode, (l) => ({ ...l, items: [...l.items, pendingItem] }));
    try {
      const res = await apiFetch(`/api/lists/${shareCode}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines: [{ rawText, ...(chosenKind ? { kind: chosenKind } : {}) }] }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { list }: { list: ShoppingList } = await res.json();
      // Keep any other add that's still on its way.
      patchList(shareCode, (l) => ({ ...list, items: [...list.items, ...l.items.filter((i) => isOtherPending(i.id))] }));
      refreshMyListWidget();
    } catch {
      patchList(shareCode, (l) => ({ ...l, items: l.items.filter((i) => i.id !== tempId) }));
      setAddText((current) => current || rawText);
      Alert.alert(he.common.error);
    }
  }

  // The ✕ on a home-card row. The row goes at once; if the server says no,
  // it comes back where it was.
  async function removeItem(itemId: string) {
    const shareCode = selected?.shareCode;
    if (!shareCode) return;
    const index = selected.items.findIndex((i) => i.id === itemId);
    const removed = selected.items[index];
    if (!removed) return;
    patchList(shareCode, (l) => ({ ...l, items: l.items.filter((i) => i.id !== itemId) }));
    try {
      const res = await apiFetch(`/api/lists/${shareCode}/items/${itemId}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { list }: { list: ShoppingList } = await res.json();
      // Keep any add that's still on its way.
      patchList(shareCode, (l) => ({
        ...list,
        items: [...list.items, ...l.items.filter((i) => i.id.startsWith("pending-"))],
      }));
      refreshMyListWidget();
    } catch {
      patchList(shareCode, (l) =>
        l.items.some((i) => i.id === itemId)
          ? l
          : { ...l, items: [...l.items.slice(0, index), removed, ...l.items.slice(index)] },
      );
      Alert.alert(he.common.error);
    }
  }

  // A photo of a written list -> recognized lines -> a quick review -> added to the list.
  function openPhotoPicker() {
    // Reading a photo is a paid call, so it's for registered users - a guest is offered to sign up.
    if (!loggedIn) {
      Alert.alert(
        he.list.photo.title,
        he.list.photo.loginRequired,
        [
          { text: he.home.register, onPress: () => router.push("/register") },
          { text: he.home.login, onPress: () => router.push("/login") },
          { text: he.myList.manage.cancel, style: "cancel" },
        ],
        { cancelable: true },
      );
      return;
    }
    Alert.alert(
      he.list.photo.title,
      undefined,
      [
        { text: he.list.photo.takePhoto, onPress: () => void addFromPhoto("camera") },
        { text: he.list.photo.fromGallery, onPress: () => void addFromPhoto("gallery") },
        { text: he.myList.manage.cancel, style: "cancel" },
      ],
      { cancelable: true },
    );
  }

  async function addFromPhoto(source: "camera" | "gallery") {
    let uri: string | null;
    try {
      uri = await pickListPhoto(source);
    } catch {
      Alert.alert(he.common.error);
      return;
    }
    if (!uri) return;
    setPhotoText("");
    setPhotoError(null);
    setPhotoStage("recognizing");
    try {
      const lines = await recognizeListPhoto(uri);
      setPhotoText(lines.join("\n"));
      setPhotoStage(lines.length > 0 ? "review" : "error");
    } catch (error) {
      if (error instanceof ListPhotoError && error.reason === "limit") {
        setPhotoError(he.list.photo.dailyLimit(error.limit ?? 5));
      } else if (error instanceof ListPhotoError && error.reason === "login") {
        setPhotoError(he.list.photo.loginRequired);
      }
      setPhotoStage("error");
    }
  }

  async function addPhotoLines() {
    const shareCode = selected?.shareCode;
    const allLines = photoText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (!shareCode || allLines.length === 0) return;
    // Lines already on the list go in only if the shopper says "הוסף בכל זאת".
    const { fresh, repeated } = splitDuplicateLines(allLines, selected.items);
    const lines = repeated.length > 0 && (await confirmDuplicate(repeated)) ? allLines : fresh;
    if (lines.length === 0) {
      setPhotoStage(null);
      return;
    }
    setPhotoAdding(true);
    try {
      const res = await apiFetch(`/api/lists/${shareCode}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines: lines.map((rawText) => ({ rawText })) }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { list }: { list: ShoppingList } = await res.json();
      patchList(shareCode, () => list);
      setExpanded(true);
      setPhotoStage(null);
      refreshMyListWidget();
    } catch {
      Alert.alert(he.common.error);
    } finally {
      setPhotoAdding(false);
    }
  }

  function openSharing() {
    if (selected?.shareCode) router.push(`/sharing/${selected.shareCode}`);
  }

  function goShopping() {
    if (selected?.shareCode) router.push({ pathname: "/branches", params: { listCode: selected.shareCode } });
  }

  async function handleRename(name: string) {
    const shareCode = selected?.shareCode;
    if (!shareCode) return;
    try {
      const res = await apiFetch(`/api/lists/${shareCode}/name`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      patchList(shareCode, (l) => ({ ...l, name }));
      setRenaming(false);
      refreshMyListWidget();
    } catch {
      Alert.alert(he.common.error);
    }
  }

  async function handleTogglePin(list: ShoppingList) {
    const shareCode = list.shareCode;
    if (!shareCode) return;
    const pinned = !list.isPinned;
    try {
      const res = await apiFetch(`/api/lists/${shareCode}/pin`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinned }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      patchList(shareCode, (l) => ({ ...l, isPinned: pinned }));
      if (pinned) Alert.alert(he.myList.manage.pinTitle, he.myList.manage.pinExplain);
    } catch {
      Alert.alert(he.common.error);
    }
  }

  async function handleDelete(list: ShoppingList) {
    const shareCode = list.shareCode;
    if (!shareCode) return;
    try {
      const res = await apiFetch(`/api/lists/${shareCode}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch {
      Alert.alert(he.common.error);
      return;
    }
    const remaining = lists.filter((l) => l.shareCode !== shareCode);
    setLists(remaining);
    const next = remaining[remaining.length - 1] ?? null;
    setSelectedCode(next?.shareCode ?? null);
    setExpanded(false);
    if (next?.shareCode) await setMyListCode(next.shareCode);
    else await clearMyListCode();
    refreshMyListWidget();
  }

  async function handleLeave(list: ShoppingList) {
    const shareCode = list.shareCode;
    if (!shareCode) return;
    try {
      const res = await apiFetch(`/api/lists/${shareCode}/leave`, { method: "POST" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if ((await getMyListCode()) === shareCode) await clearMyListCode();
      patchList(shareCode, () => null);
      refreshMyListWidget();
      await loadLists();
    } catch {
      Alert.alert(he.common.error);
    }
  }

  // A participant who isn't the owner can't rename or delete the list (the server allows
  // neither) - their menu is about their own part in it: who's in it, and leaving.
  function openMemberMenu(list: ShoppingList) {
    Alert.alert(
      listDisplayName(list),
      undefined,
      [
        { text: he.myList.sharing.buttonLabel, onPress: openSharing },
        {
          text: he.myList.sharing.leave,
          style: "destructive",
          onPress: () =>
            Alert.alert(
              he.myList.sharing.leave,
              he.myList.sharing.leaveConfirm,
              [
                { text: he.myList.manage.cancel, style: "cancel" },
                { text: he.myList.sharing.leave, style: "destructive", onPress: () => handleLeave(list) },
              ],
              { cancelable: true },
            ),
        },
        { text: he.myList.manage.cancel, style: "cancel" },
      ],
      { cancelable: true },
    );
  }

  function openListMenu(list: ShoppingList) {
    // At most three buttons: Android's Alert drops any beyond that (it once hid "cancel").
    // Tapping outside closes it too.
    Alert.alert(
      listDisplayName(list),
      undefined,
      [
        { text: he.myList.manage.rename, onPress: () => setRenaming(true) },
        {
          text: he.myList.manage.delete,
          style: "destructive",
          onPress: () =>
            Alert.alert(
              he.myList.manage.delete,
              he.myList.manage.deleteConfirm,
              [
                { text: he.myList.manage.cancel, style: "cancel" },
                { text: he.myList.manage.delete, style: "destructive", onPress: () => handleDelete(list) },
              ],
              { cancelable: true },
            ),
        },
        { text: he.myList.manage.cancel, style: "cancel" },
      ],
      { cancelable: true },
    );
  }

  // Avoid a layout flash while the AsyncStorage/fetch check is in flight.
  if (!checked) return null;

  const codeEntry = (
    <View style={styles.container}>
      {!showCodeInput ? (
        <Pressable onPress={() => setShowCodeInput(true)} hitSlop={8}>
          <Text style={styles.haveCodeLink}>{he.myList.haveCode}</Text>
        </Pressable>
      ) : (
        <View style={styles.codeRow}>
          <TextInput
            value={codeInput}
            onChangeText={setCodeInput}
            placeholder={he.myList.codePlaceholder}
            style={styles.codeInput}
            autoCapitalize="none"
          />
          <Button onPress={handleOpenByCode} disabled={!codeInput.trim()}>
            {he.myList.openByCode}
          </Button>
        </View>
      )}
    </View>
  );

  if (!selected) {
    if (!loggedIn) return codeEntry;
    return (
      <View style={styles.section}>
        <View style={[styles.card, styles.emptyCard]}>
          <Text style={styles.emptyEmoji}>🛒</Text>
          <Text style={styles.emptyTitle}>{he.home.emptyTitle}</Text>
          <Text style={styles.emptyBody}>{he.home.emptyBody}</Text>
          <Button fullWidth onPress={() => router.push("/list/new")}>
            {he.home.emptyCta}
          </Button>
        </View>
        {codeEntry}
      </View>
    );
  }

  // While someone shops a shared list, its ticks show here: what's taken, what wasn't
  // found, and what's left - which goes first, so the collapsed card shows what remains.
  const progress = selected.householdId ? listProgress(selected.items, nowMs) : null;
  const stateOf = (item: (typeof selected.items)[number]) => listItemCheckState(item, nowMs);
  const rank = (item: (typeof selected.items)[number]) => {
    const state = stateOf(item);
    return state.checked ? 2 : state.notFound ? 1 : 0;
  };
  const items = progress ? [...selected.items].sort((a, b) => rank(a) - rank(b)) : selected.items;
  const selectedSharing = sharing[selected.id] ?? OWN_UNSHARED;
  const visibleItems = expanded ? items : items.slice(0, COLLAPSED_ITEM_COUNT);
  const hiddenCount = items.length - visibleItems.length;

  return (
    <View style={styles.section}>
      {loggedIn && (
        <>
          {/* "New list" sits by the title, so it stays in view however many lists there are. */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{he.home.myLists}</Text>
            <Pressable
              onPress={() => router.push("/list/new")}
              style={styles.newListButton}
              hitSlop={6}
              accessibilityRole="button"
            >
              <Text style={styles.newListPlus}>+</Text>
              <Text style={styles.newListText}>{he.myList.manage.newList}</Text>
            </Pressable>
          </View>
          <ReorderableChips
            chips={lists.map((list) => ({
              id: list.id,
              label: `${list.isPinned ? "📌 " : ""}${(sharing[list.id]?.memberCount ?? 1) > 1 ? "👥 " : ""}${listDisplayName(list)}`,
              selected: list.shareCode === selected.shareCode,
            }))}
            onPress={(id) => {
              const list = lists.find((l) => l.id === id);
              if (list) void selectList(list);
            }}
            onReorder={handleReorder}
          />
        </>
      )}

      <View style={styles.card}>
        <View style={styles.headerRow}>
          <Pressable style={styles.headerStart} onPress={openFullList} hitSlop={6}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {selected.isPinned && selectedSharing.role !== "owner" ? "📌 " : ""}
              {listDisplayName(selected)}
            </Text>
            <Text style={styles.cardCount}>{he.myList.widget.productCount(items.length)}</Text>
          </Pressable>
          {loggedIn && (
            <View style={styles.headerEnd}>
              {/* Who takes part + inviting - the list's sharing panel. */}
              <Pressable
                onPress={openSharing}
                hitSlop={8}
                style={[styles.peopleButton, selectedSharing.memberCount > 1 && styles.peopleButtonShared]}
                accessibilityRole="button"
                accessibilityLabel={he.myList.sharing.buttonLabel}
              >
                <PeopleIcon color={COLORS.cyan700} />
                {selectedSharing.memberCount > 1 && (
                  <Text style={styles.peopleCount}>{selectedSharing.memberCount}</Text>
                )}
                {selectedSharing.pendingCount > 0 && <View style={styles.pendingDot} />}
              </Pressable>
              {/* Pinning is a first-class action on the card, not buried in the menu. */}
              {selectedSharing.role === "owner" && (
                <Pressable
                  onPress={() => handleTogglePin(selected)}
                  hitSlop={8}
                  style={[styles.pinButton, selected.isPinned && styles.pinButtonActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: Boolean(selected.isPinned) }}
                  accessibilityLabel={selected.isPinned ? he.myList.manage.unpin : he.myList.manage.pin}
                >
                  <PinIcon color={selected.isPinned ? COLORS.cyan700 : COLORS.neutral500} size={15} />
                  <Text style={[styles.pinButtonText, selected.isPinned && styles.pinButtonTextActive]}>
                    {selected.isPinned ? he.myList.manage.pinned : he.myList.manage.pinShort}
                  </Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => (selectedSharing.role === "owner" ? openListMenu(selected) : openMemberMenu(selected))}
                hitSlop={10}
                style={styles.menuButton}
                accessibilityLabel={he.myList.widget.menuAccessibilityLabel}
              >
                <MoreIcon />
              </Pressable>
            </View>
          )}
        </View>

        {loggedIn && selectedSharing.pendingCount > 0 && (
          <Pressable style={styles.pendingBanner} onPress={openSharing} accessibilityRole="button">
            <Text style={styles.pendingBannerText}>{he.myList.sharing.pendingCount(selectedSharing.pendingCount)}</Text>
            <Text style={styles.pendingBannerAction}>{he.myList.sharing.approve}</Text>
          </Pressable>
        )}

        {/* Typed into right here; while there's text the mic turns into a
            green "add" check (Enter adds too). */}
        <View style={styles.actionRow}>
          <View style={styles.addField}>
            <Text style={styles.addFieldPlus}>+</Text>
            <TextInput
              value={addText}
              onChangeText={setAddText}
              onSubmitEditing={handleSubmitAdd}
              submitBehavior="submit"
              returnKeyType="done"
              placeholder={he.myList.widget.addProductPlaceholder}
              placeholderTextColor={COLORS.neutral500}
              maxLength={80}
              style={styles.addFieldInput}
            />
          </View>
          <Pressable
            style={styles.micButton}
            onPress={openPhotoPicker}
            accessibilityRole="button"
            accessibilityLabel={he.myList.widget.cameraAccessibilityLabel}
          >
            <CameraIcon />
          </Pressable>
          {addText.trim() ? (
            <Pressable
              style={[styles.micButton, styles.addButton]}
              onPress={handleSubmitAdd}
              accessibilityRole="button"
              accessibilityLabel={he.myList.widget.addProduct}
            >
              <CheckIcon />
            </Pressable>
          ) : (
            <Pressable
              style={styles.micButton}
              onPress={() => Alert.alert(he.myList.widget.micComingSoon)}
              accessibilityLabel={he.myList.widget.micAccessibilityLabel}
            >
              <MicIcon />
            </Pressable>
          )}
        </View>

        {/* One tap says which kind and adds the line. Ignoring them adds it as typed. */}
        {addTextKinds.length > 0 && (
          <View style={styles.kindsRow}>
            <Text style={styles.kindsHint}>{he.myList.widget.kindsHint}</Text>
            {addTextKinds.map((kind) => (
              <Pressable
                key={kind.label}
                style={styles.kindChip}
                onPress={() => void addItem(addText.trim(), kind)}
                accessibilityRole="button"
                accessibilityLabel={`${addText.trim()} ${kind.label}`}
              >
                <Text style={styles.kindChipText}>{kind.label}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {items.length === 0 ? (
          <Text style={styles.emptyText}>{he.myList.widget.emptyListHint}</Text>
        ) : (
          <>
            {progress && (
              <View style={styles.progressBox} accessibilityLiveRegion="polite">
                <View style={styles.progressHeader}>
                  <Text style={styles.progressTitle} numberOfLines={1}>
                    {he.myList.widget.shoppingNow(progress.shoppers)}
                  </Text>
                  <Text style={styles.progressCount}>{he.myList.widget.takenProgress(progress.taken, progress.total)}</Text>
                </View>
                <ProgressBar value={progress.total === 0 ? 0 : (progress.taken + progress.notFound) / progress.total} />
                {progress.notFound > 0 && (
                  <Text style={styles.progressNotFound}>{he.myList.widget.notFoundCount(progress.notFound)}</Text>
                )}
              </View>
            )}
            <View style={styles.itemsList}>
              {visibleItems.map((item) => {
                const matchedId = item.classification
                  ? resolveBeforeBranch(item.classification, products).matchedProductId
                  : undefined;
                const product = matchedId ? productById.get(matchedId) : undefined;
                // What was typed, and under it what was chosen for it (popup / in store).
                const { name, chosen } = itemDisplay(item, products);
                const icon = CATEGORY_ICON[product?.category ?? item.classification?.category ?? "other"];
                // No checkbox: the list is for writing only - items are marked as collected
                // on the shopping screens, whose ticks on a shared list show here read-only.
                const tick = stateOf(item);
                return (
                  <Pressable key={item.id} style={styles.itemRow} onPress={openFullList}>
                    <View style={styles.itemIcon}>
                      <Text style={styles.itemIconText}>{icon}</Text>
                    </View>
                    <View style={styles.itemNames}>
                      <Text style={[styles.itemName, tick.checked && styles.itemNameTaken]} numberOfLines={1}>
                        {name}
                      </Text>
                      {chosen ? (
                        <Text style={styles.itemChosen} numberOfLines={1}>
                          {chosen}
                        </Text>
                      ) : null}
                      {tick.checked ? (
                        <Text style={styles.itemTaken} numberOfLines={1}>
                          ✓ {he.myList.widget.takenBy(item.checkedByName)}
                        </Text>
                      ) : tick.notFound ? (
                        <Text style={styles.itemNotFound} numberOfLines={1}>
                          {he.myList.widget.notFoundMark}
                        </Text>
                      ) : null}
                    </View>
                    {/* An add still on its way has no server id yet, so nothing to remove. */}
                    {!item.id.startsWith("pending-") && (
                      <Pressable
                        onPress={() => void removeItem(item.id)}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel={he.myList.editor.removeItem}
                        style={styles.itemRemove}
                      >
                        <RemoveIcon />
                      </Pressable>
                    )}
                  </Pressable>
                );
              })}
            </View>

            {items.length > COLLAPSED_ITEM_COUNT && (
              <Pressable style={styles.expandRow} onPress={() => setExpanded((v) => !v)}>
                <Text style={styles.expandText}>
                  {expanded ? he.myList.widget.showLess : he.myList.widget.moreCount(hiddenCount)}
                </Text>
                <Text style={styles.expandChevron}>{expanded ? "︿" : "⌄"}</Text>
              </Pressable>
            )}
          </>
        )}

        <Button fullWidth onPress={goShopping} disabled={items.length === 0}>
          {he.home.goShopping}
        </Button>
      </View>

      <PhotoListModal
        stage={photoStage}
        text={photoText}
        onChangeText={setPhotoText}
        busy={photoAdding}
        errorMessage={photoError}
        onAdd={addPhotoLines}
        onRetry={() => {
          setPhotoStage(null);
          openPhotoPicker();
        }}
        onClose={() => setPhotoStage(null)}
      />

      <RenameListModal
        visible={renaming}
        initialName={selected.name ?? ""}
        onCancel={() => setRenaming(false)}
        onSave={handleRename}
      />
      {duplicateModal}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    width: "100%",
    maxWidth: 360,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: FONTS.bold,
    color: COLORS.neutral900,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  newListButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.neutral200,
    backgroundColor: COLORS.white,
    paddingStart: 6,
    paddingEnd: 12,
    paddingVertical: 4,
  },
  newListPlus: {
    width: 22,
    height: 22,
    borderRadius: 11,
    overflow: "hidden",
    backgroundColor: COLORS.cyan600,
    color: COLORS.white,
    fontSize: 16,
    lineHeight: 22,
    textAlign: "center",
    fontFamily: FONTS.semiBold,
  },
  newListText: {
    fontSize: 14,
    fontFamily: FONTS.semiBold,
    color: COLORS.cyan700,
  },
  container: {
    width: "100%",
    alignItems: "center",
    gap: 8,
  },
  // Hosts several independent tap targets (title, add row, mic, item rows,
  // expand, go shopping), so it can't be a single outer Pressable.
  card: {
    width: "100%",
    flexDirection: "column",
    gap: 12,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    padding: 16,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  emptyCard: {
    alignItems: "center",
    paddingVertical: 24,
  },
  emptyEmoji: {
    fontSize: 36,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: FONTS.semiBold,
    color: COLORS.neutral900,
    textAlign: "center",
  },
  emptyBody: {
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.neutral600,
    textAlign: "center",
    marginBottom: 4,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  headerStart: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    flexShrink: 1,
  },
  cardTitle: {
    fontSize: 17,
    fontFamily: FONTS.semiBold,
    color: COLORS.neutral900,
    flexShrink: 1,
  },
  cardCount: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.neutral500,
  },
  headerEnd: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  peopleButton: {
    minWidth: 36,
    height: 32,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 8,
  },
  peopleButtonShared: {
    backgroundColor: COLORS.cyan50,
  },
  pinButton: {
    height: 32,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.neutral200,
    paddingHorizontal: 10,
  },
  // Tonal, not solid: on the card only "go shopping" is a filled button.
  pinButtonActive: {
    backgroundColor: COLORS.cyan50,
    borderColor: COLORS.cyan50,
  },
  pinButtonText: {
    fontSize: 13,
    fontFamily: FONTS.semiBold,
    color: COLORS.neutral600,
  },
  pinButtonTextActive: {
    color: COLORS.cyan700,
  },
  peopleCount: {
    fontSize: 13,
    fontFamily: FONTS.semiBold,
    color: COLORS.cyan700,
  },
  pendingDot: {
    position: "absolute",
    top: 2,
    end: 2,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#dc2626",
    borderWidth: 1.5,
    borderColor: COLORS.white,
  },
  pendingBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    borderRadius: 12,
    backgroundColor: "#fffbeb",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  pendingBannerText: {
    flexShrink: 1,
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: "#92400e",
  },
  pendingBannerAction: {
    fontSize: 13,
    fontFamily: FONTS.semiBold,
    color: COLORS.cyan700,
  },
  menuButton: {
    padding: 4,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  kindsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  kindsHint: {
    fontSize: 13,
    fontFamily: FONTS.medium,
    color: COLORS.neutral500,
  },
  kindChip: {
    minHeight: 36,
    justifyContent: "center",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.cyan500,
    backgroundColor: COLORS.cyan50,
    paddingHorizontal: 14,
  },
  kindChipText: {
    fontSize: 14,
    fontFamily: FONTS.semiBold,
    color: COLORS.cyan700,
  },
  addField: {
    flex: 1,
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.neutral200,
    backgroundColor: COLORS.neutral50,
    paddingHorizontal: 14,
  },
  addFieldPlus: {
    fontSize: 20,
    fontFamily: FONTS.semiBold,
    color: COLORS.cyan600,
  },
  addFieldInput: {
    flex: 1,
    height: "100%",
    padding: 0,
    fontSize: 15,
    fontFamily: FONTS.regular,
    color: COLORS.neutral900,
    textAlign: "right",
  },
  // Same height and corner as the field beside them, so the row reads as one control.
  micButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.cyan50,
    alignItems: "center",
    justifyContent: "center",
  },
  addButton: {
    backgroundColor: COLORS.green600,
  },
  itemsList: {
    gap: 2,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 6,
  },
  itemIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: COLORS.cyan50,
    alignItems: "center",
    justifyContent: "center",
  },
  itemIconText: {
    fontSize: 15,
  },
  itemNames: {
    flex: 1,
  },
  itemRemove: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  itemChosen: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.neutral500,
  },
  itemName: {
    fontSize: 15,
    fontFamily: FONTS.regular,
    color: COLORS.neutral900,
  },
  itemNameTaken: {
    color: COLORS.neutral500,
    textDecorationLine: "line-through",
  },
  itemTaken: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.green600,
  },
  itemNotFound: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: "#92400e",
  },
  progressBox: {
    gap: 6,
    padding: 10,
    borderRadius: 12,
    backgroundColor: COLORS.cyan50,
  },
  progressHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  progressTitle: {
    flexShrink: 1,
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: COLORS.cyan700,
  },
  progressCount: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.neutral700,
  },
  progressNotFound: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: "#92400e",
  },
  emptyText: {
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.neutral500,
    textAlign: "center",
    paddingVertical: 4,
  },
  expandRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingTop: 6,
  },
  expandText: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: COLORS.neutral500,
  },
  expandChevron: {
    fontSize: 13,
    color: COLORS.neutral500,
  },
  haveCodeLink: {
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.neutral500,
    textDecorationLine: "underline",
  },
  codeRow: {
    flexDirection: "row",
    width: "100%",
    gap: 8,
  },
  codeInput: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.neutral200,
    backgroundColor: COLORS.white,
    paddingHorizontal: 12,
    paddingVertical: 8,
    textAlign: "center",
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.neutral900,
  },
});

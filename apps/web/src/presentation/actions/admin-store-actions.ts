"use server";

import { del } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { MapEdge } from "@smartroute/core/domain/entities/map-edge";
import type { MapNode, MapNodeType } from "@smartroute/core/domain/entities/map-node";
import type { GeoPoint } from "@smartroute/core/domain/value-objects/geo-point";
import { aliasKeys } from "@smartroute/core/application/classification/imported-aliases";
import { clampFootstepScale } from "@smartroute/core/map/footstep-trail";
import { findShelfGroup } from "@smartroute/core/domain/value-objects/shelf-group";
import {
  adminUserRepository,
  catalogAdminRepository,
  edgeRepository,
  mapMarkRepository,
  mapVideoRepository,
  nodeRepository,
  priceRepository,
  productListingRepository,
  promotionRepository,
  storeRepository,
  walkableMapRepository,
} from "@/src/infrastructure/container";
import { readImageDimensions } from "@/src/infrastructure/image-dimensions";
import type { MapChanges, MapNodePatch } from "@/src/infrastructure/repositories/interfaces/node-repository";
import { mapImageExtension } from "@/src/presentation/map-image";
import { mapVideoPathPrefix } from "@/src/presentation/map-videos";
import { NODE_TYPE_LABELS } from "@/src/presentation/node-type-labels";
import { requireAdmin } from "@/src/presentation/auth/admin";

export async function createStore(formData: FormData): Promise<void> {
  await requireAdmin("stores");
  const name = String(formData.get("name") ?? "").trim();
  const chainId = String(formData.get("chainId") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const mapWidth = Number(formData.get("mapWidth") ?? 1000);
  const mapHeight = Number(formData.get("mapHeight") ?? 1000);
  if (!name || !chainId) return;

  const now = new Date().toISOString();
  const store = await storeRepository.create({
    id: crypto.randomUUID(),
    chainId,
    name,
    address,
    city,
    mapImageUrl: "",
    mapWidth,
    mapHeight,
    isActive: true,
    promotionsEnabled: true,
    footstepScale: 1,
    createdAt: now,
    updatedAt: now,
  });

  revalidatePath("/admin/stores");
  redirect(`/admin/stores/${store.id}`);
}

export async function updateStore(storeId: string, formData: FormData): Promise<void> {
  await requireAdmin("stores");
  const name = String(formData.get("name") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const isActive = formData.get("isActive") === "on";
  const promotionsEnabled = formData.get("promotionsEnabled") === "on";

  await storeRepository.update(storeId, {
    name,
    address,
    city,
    isActive,
    promotionsEnabled,
    updatedAt: new Date().toISOString(),
  });

  revalidatePath(`/admin/stores/${storeId}`);
  revalidatePath("/admin/stores");
}

/** Sets how big the footprint trail is drawn on this store's route map (web and app). */
export async function updateFootstepScale(storeId: string, footstepScale: number): Promise<void> {
  await requireAdmin("stores");
  await storeRepository.update(storeId, {
    footstepScale: clampFootstepScale(footstepScale),
    updatedAt: new Date().toISOString(),
  });
  revalidatePath(`/admin/stores/${storeId}`);
}

/**
 * Links the store to its branch in the chains' price files, so "the cheapest
 * basket" opens this store's map instead of the plain list. Empty = unlink.
 */
export async function setStorePriceBranch(storeId: string, formData: FormData): Promise<void> {
  await requireAdmin("stores");
  const raw = String(formData.get("branchId") ?? "");
  const branchId = raw ? Number(raw) : null;
  if (branchId !== null && !Number.isInteger(branchId)) return;
  await priceRepository.setStoreBranch(storeId, branchId);
  revalidatePath(`/admin/stores/${storeId}`);
}

/**
 * Hard delete, not a soft-delete via isActive (which already exists via
 * updateStore for hiding a store from customers without losing data). Cascades
 * to the store's layout (nodes/edges/product listings) and any promotion whose
 * attachedNodeId points at one of those nodes - such a promotion is dead the
 * moment its node is gone, regardless of the promotion's own storeId (a
 * chain-wide promotion with no storeId still targets one specific node).
 * Historical records (routes, shopping lists, analytics events) are left as
 * orphaned rows - they're past-session data, not live configuration, and
 * nothing in the admin UI lists them by store.
 */
export async function deleteStore(storeId: string): Promise<void> {
  await requireAdmin("stores");
  const store = await storeRepository.findById(storeId);
  if (!store) return;

  const [nodes, edges, listings, promotions, videos] = await Promise.all([
    nodeRepository.findByStore(storeId),
    edgeRepository.findByStore(storeId),
    productListingRepository.findByStore(storeId),
    promotionRepository.findAll(),
    mapVideoRepository.findByStore(storeId),
  ]);

  const nodeIds = new Set(nodes.map((n) => n.id));
  const orphanedPromotions = promotions.filter(
    (p) => p.storeId === storeId || nodeIds.has(p.attachedNodeId),
  );

  await Promise.all([
    ...listings.map((l) => productListingRepository.delete(l.id)),
    ...edges.map((e) => edgeRepository.delete(e.id)),
    ...nodes.map((n) => nodeRepository.delete(n.id)),
    ...orphanedPromotions.map((p) => promotionRepository.delete(p.id)),
    ...videos.map((v) => mapVideoRepository.delete(v.id)),
  ]);
  if (videos.length > 0) {
    await del(videos.map((v) => v.videoUrl)).catch(() => {});
  }

  if (store.mapImageUrl) {
    await del(store.mapImageUrl).catch(() => {});
  }

  await mapMarkRepository.deleteByStore(storeId);
  await walkableMapRepository.deleteMask(storeId);
  await priceRepository.setStoreBranch(storeId, null);
  await adminUserRepository.removeStoreFromAll(storeId);
  await storeRepository.delete(storeId);

  revalidatePath("/admin/stores");
  redirect("/admin/stores");
}

/**
 * Mapping permission is per store, and every node/edge action is called with
 * the store id it was granted for - so the node it touches must belong to that
 * store, or a mapper of one store could edit another's map by passing its ids.
 */
async function assertNodeInStore(storeId: string, nodeId: string): Promise<void> {
  const node = await nodeRepository.findById(nodeId);
  if (node?.storeId !== storeId) throw new Error("Unauthorized");
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function createNode(storeId: string, formData: FormData): Promise<void> {
  await requireAdmin({ mapStore: storeId });
  const type = String(formData.get("type") ?? "waypoint") as MapNodeType;
  const rawLabel = String(formData.get("label") ?? "").trim();
  // Only "department" is customer-facing (shown on the shopper's map/checklist), so it's the
  // only type that requires a real typed label - entrance/checkout/waypoint fall back to their
  // generic type name when left blank, matching the "no need to name them" admin UX.
  const label = rawLabel || (type === "department" ? "" : NODE_TYPE_LABELS[type]);
  const x = Number(formData.get("x") ?? 0);
  const y = Number(formData.get("y") ?? 0);
  const zone = String(formData.get("zone") ?? "").trim() || undefined;
  const iconKey = String(formData.get("iconKey") ?? "").trim() || undefined;
  // The map editor's click-to-add pre-generates the id so it can select the new waypoint and
  // chain an edge to it right away, without waiting for this round-trip.
  const requestedId = String(formData.get("id") ?? "");
  const id = UUID_PATTERN.test(requestedId) ? requestedId : crypto.randomUUID();
  if (!label) return;

  await nodeRepository.create({
    id,
    storeId,
    type,
    label,
    position: { x, y },
    zone,
    iconKey,
  });

  revalidatePath(`/admin/stores/${storeId}`);
}

/**
 * Deletes a node together with everything that points at it - its edges and the products
 * listed there. Left behind, an orphaned listing sends routes to a stop that no longer
 * exists on the map, and route building fails for any list containing that product.
 */
export async function deleteNode(storeId: string, nodeId: string): Promise<void> {
  await requireAdmin({ mapStore: storeId });
  await assertNodeInStore(storeId, nodeId);
  const [edges, listings] = await Promise.all([
    edgeRepository.findByStore(storeId),
    productListingRepository.findByStore(storeId),
  ]);
  await Promise.all([
    ...edges.filter((e) => e.fromNodeId === nodeId || e.toNodeId === nodeId).map((e) => edgeRepository.delete(e.id)),
    ...listings.filter((l) => l.nodeId === nodeId).map((l) => productListingRepository.delete(l.id)),
  ]);
  await nodeRepository.delete(nodeId);
  await mapMarkRepository.unmark(storeId, [nodeId]);
  revalidatePath(`/admin/stores/${storeId}`);
}

/**
 * Checks departments off as mapped, or clears their check. Admin bookkeeping only, so it's written
 * right away instead of waiting in the editor's draft: nothing the customers see changes.
 */
export async function setDepartmentsMapped(storeId: string, nodeIds: string[], mapped: boolean): Promise<void> {
  await requireAdmin({ mapStore: storeId });
  if (!Array.isArray(nodeIds)) throw new Error("Invalid departments");
  const asked = new Set(nodeIds.map(String));
  const departments = (await nodeRepository.findByStore(storeId))
    .filter((n) => n.type === "department" && asked.has(n.id))
    .map((n) => n.id);
  if (mapped) await mapMarkRepository.mark(storeId, departments);
  else await mapMarkRepository.unmark(storeId, departments);
  revalidatePath(`/admin/stores/${storeId}`);
}

/**
 * Pins a video the editor just uploaded to Blob (via the video-upload route) on the store's map.
 * The URL comes from the browser, so it must point into this store's video folder on our Blob store.
 */
export async function addMapVideo(
  storeId: string,
  video: { videoUrl: string; title: string; x: number; y: number },
): Promise<void> {
  await requireAdmin({ mapStore: storeId });
  const url = new URL(video.videoUrl);
  if (
    url.protocol !== "https:" ||
    !url.hostname.endsWith(".blob.vercel-storage.com") ||
    !url.pathname.startsWith(`/${mapVideoPathPrefix(storeId)}`)
  ) {
    throw new Error("Invalid video URL");
  }
  const clamp = (n: number) => Math.max(0, Math.min(1, Number(n) || 0));
  await mapVideoRepository.create({
    id: crypto.randomUUID(),
    storeId,
    position: { x: clamp(video.x), y: clamp(video.y) },
    title: video.title.trim() || "סרטון",
    videoUrl: url.toString(),
    createdAt: new Date().toISOString(),
  });
  revalidatePath(`/admin/stores/${storeId}`);
}

async function findMapVideoInStore(storeId: string, videoId: string) {
  const video = await mapVideoRepository.findById(videoId);
  if (video?.storeId !== storeId) throw new Error("Unauthorized");
  return video;
}

export async function deleteMapVideo(storeId: string, videoId: string): Promise<void> {
  await requireAdmin({ mapStore: storeId });
  const video = await findMapVideoInStore(storeId, videoId);
  await mapVideoRepository.delete(videoId);
  await del(video.videoUrl).catch(() => {});
  revalidatePath(`/admin/stores/${storeId}`);
}

export async function addProductToNode(storeId: string, nodeId: string, formData: FormData): Promise<void> {
  await requireAdmin({ mapStore: storeId });
  await assertNodeInStore(storeId, nodeId);
  const productId = String(formData.get("productId") ?? "");
  if (!productId) return;
  // One product, one node, per store - guard against it already being listed anywhere
  // else in this store (not just this exact node) before adding a second listing.
  const storeListings = await productListingRepository.findByStore(storeId);
  if (storeListings.some((l) => l.productId === productId)) return;
  await productListingRepository.create({ id: crypto.randomUUID(), productId, storeId, nodeId });
  // Placed by hand: whatever "not sold here" said before, it's on the shelf now.
  await catalogAdminRepository.setExcluded(storeId, [productId], false);
  revalidatePath(`/admin/stores/${storeId}`);
}

export async function removeProductFromNode(storeId: string, nodeId: string, productId: string): Promise<void> {
  await requireAdmin({ mapStore: storeId });
  const storeListings = await productListingRepository.findByStore(storeId);
  const match = storeListings.find((l) => l.productId === productId && l.nodeId === nodeId);
  if (!match) return;
  await productListingRepository.delete(match.id);
  revalidatePath(`/admin/stores/${storeId}`);
}

/**
 * Places a whole shelf group at a node: every product of the group in the store's
 * price-branch file that isn't placed in the store yet (one product, one node per
 * store - products already placed elsewhere stay where they are). Returns how many
 * were placed.
 */
export async function placeShelfGroupOnNode(storeId: string, nodeId: string, groupId: string): Promise<number> {
  await requireAdmin({ mapStore: storeId });
  await assertNodeInStore(storeId, nodeId);
  if (!findShelfGroup(groupId)) throw new Error(`Unknown shelf group ${groupId}`);
  const productIds = (await catalogAdminRepository.unplacedGroupProducts(storeId, groupId)).map((p) => p.id);
  await productListingRepository.createMany(
    productIds.map((productId) => ({ id: crypto.randomUUID(), productId, storeId, nodeId })),
  );
  revalidatePath(`/admin/stores/${storeId}`);
  return productIds.length;
}

/**
 * Places at a node every product of the store's branch file answering exactly to an
 * alias ("ג'ין") - those not placed anywhere in the store yet, and with `moveOthers` also
 * those placed at other nodes (one product, one node per store). Products marked as not
 * sold here are left out. Returns how many were placed and moved.
 */
export async function placeAliasOnNode(
  storeId: string,
  nodeId: string,
  alias: string,
  moveOthers: boolean,
): Promise<{ placed: number; moved: number }> {
  await requireAdmin({ mapStore: storeId });
  await assertNodeInStore(storeId, nodeId);
  const products = await catalogAdminRepository.aliasProducts(storeId, aliasKeys(alias.trim()));
  const unplaced = products.filter((p) => p.nodeId === null).map((p) => p.id);
  const elsewhere = moveOthers ? products.filter((p) => p.nodeId !== null && p.nodeId !== nodeId).map((p) => p.id) : [];
  await productListingRepository.createMany(
    unplaced.map((productId) => ({ id: crypto.randomUUID(), productId, storeId, nodeId })),
  );
  if (elsewhere.length > 0) await productListingRepository.moveToNode(storeId, elsewhere, nodeId);
  revalidatePath(`/admin/stores/${storeId}`);
  return { placed: unplaced.length, moved: elsewhere.length };
}

/** Takes a shelf group's products off one node (they become unplaced again). */
export async function removeShelfGroupFromNode(storeId: string, nodeId: string, groupId: string): Promise<void> {
  await requireAdmin({ mapStore: storeId });
  await assertNodeInStore(storeId, nodeId);
  const products = await catalogAdminRepository.groupProductsAtNode(storeId, nodeId, groupId);
  await productListingRepository.deleteAtNode(storeId, nodeId, products.map((p) => p.id));
  revalidatePath(`/admin/stores/${storeId}`);
}

/** Moves products already placed in the store to another node - the exceptions of a shelf group. */
export async function moveProductsToNode(storeId: string, productIds: string[], nodeId: string): Promise<void> {
  await requireAdmin({ mapStore: storeId });
  await assertNodeInStore(storeId, nodeId);
  await productListingRepository.moveToNode(storeId, productIds, nodeId);
  revalidatePath(`/admin/stores/${storeId}`);
}

/** Moves the products at one node answering to an alias to another node - mending an alias split between two. */
export async function moveAliasToNode(
  storeId: string,
  alias: string,
  fromNodeId: string,
  toNodeId: string,
): Promise<number> {
  await requireAdmin({ mapStore: storeId });
  await assertNodeInStore(storeId, toNodeId);
  const productIds = await catalogAdminRepository.aliasProductIdsAtNode(storeId, fromNodeId, alias);
  if (productIds.length > 0) await productListingRepository.moveToNode(storeId, productIds, toNodeId);
  revalidatePath(`/admin/stores/${storeId}`);
  return productIds.length;
}

export async function removeProductsFromNode(storeId: string, nodeId: string, productIds: string[]): Promise<void> {
  await requireAdmin({ mapStore: storeId });
  await productListingRepository.deleteAtNode(storeId, nodeId, productIds);
  revalidatePath(`/admin/stores/${storeId}`);
}

/**
 * The store's price file lists these products but they aren't on its shelves: off the
 * map, no longer counted as waiting to be placed, and skipped when their shelf group
 * is placed again. Shoppers get "not at this branch", like any unplaced product.
 */
export async function markProductsNotSold(storeId: string, productIds: string[]): Promise<void> {
  await requireAdmin({ mapStore: storeId });
  await productListingRepository.deleteInStore(storeId, productIds);
  await catalogAdminRepository.setExcluded(storeId, productIds, true);
  revalidatePath(`/admin/stores/${storeId}`);
}

/** Undoes markProductsNotSold: the products are waiting to be placed again. */
export async function unmarkProductsNotSold(storeId: string, productIds: string[]): Promise<void> {
  await requireAdmin({ mapStore: storeId });
  await catalogAdminRepository.setExcluded(storeId, productIds, false);
  revalidatePath(`/admin/stores/${storeId}`);
}

/**
 * The manager uploads a real photo/floorplan of the store instead of building one in-app. The
 * browser uploads it straight to Blob (via the map-image-upload route); this points the store's
 * mapImageUrl at it and - this is the important part - resizes mapWidth/mapHeight to match the
 * photo's own pixel aspect ratio. Node positions are stored as 0-1 fractions of
 * mapWidth/mapHeight, so changing those doesn't move any node relative to the image; what it does
 * fix is the canvas's aspect ratio matching the photo's, so the photo renders at its natural
 * proportions instead of being cropped/stretched to fit a leftover square canvas.
 * The URL comes from the browser, so it must be this store's map-image path on our Blob store.
 */
export async function setStoreMapImage(storeId: string, imageUrl: string): Promise<void> {
  await requireAdmin({ mapStore: storeId });
  const url = new URL(imageUrl);
  const ext = mapImageExtension(storeId, url.pathname.slice(1));
  if (url.protocol !== "https:" || !url.hostname.endsWith(".blob.vercel-storage.com") || !ext || url.search) {
    throw new Error("Invalid map image URL");
  }
  const store = await storeRepository.findById(storeId);
  if (!store) throw new Error("Store not found");

  // The query string skips a CDN copy of an image this upload just overwrote.
  const response = await fetch(`${url}?v=${Date.now()}`, { cache: "no-store" });
  if (!response.ok) throw new Error(`Map image not found (${response.status})`);
  const dimensions = readImageDimensions(Buffer.from(await response.arrayBuffer()), ext);

  await storeRepository.update(storeId, {
    mapImageUrl: url.toString(),
    updatedAt: new Date().toISOString(),
    ...(dimensions ? { mapWidth: dimensions.width, mapHeight: dimensions.height } : {}),
  });

  // A new image in another format lands at another path; the old one would be an orphan.
  if (store.mapImageUrl && store.mapImageUrl !== url.toString()) {
    await del(store.mapImageUrl).catch(() => {});
  }

  revalidatePath(`/admin/stores/${storeId}`);
}

const MAP_NODE_TYPES: readonly MapNodeType[] = ["entrance", "checkout", "exit", "waypoint", "department"];
const MAX_AREA_POINTS = 200;
/** Most nodes, edges and video pins one save may touch. */
const MAX_MAP_CHANGES = 5000;

const clamp01 = (v: unknown) => Math.max(0, Math.min(1, Number(v) || 0));
const cleanPoint = (p: GeoPoint): GeoPoint => ({ x: clamp01(p?.x), y: clamp01(p?.y) });
// Textareas send line breaks as \r\n in some browsers; the stored label only ever has \n.
const cleanLabel = (label: unknown) => String(label ?? "").replace(/\r\n/g, "\n").trim();

function cleanArea(area: GeoPoint[]): GeoPoint[] {
  if (!Array.isArray(area) || area.length < 3) throw new Error("An area needs at least 3 points");
  return area.slice(0, MAX_AREA_POINTS).map(cleanPoint);
}

function cleanShelfId(shelfId: unknown): string {
  if (!UUID_PATTERN.test(String(shelfId))) throw new Error("Invalid map changes");
  return String(shelfId);
}

/**
 * The map editor's "save changes": everything drafted since the last save, in one transaction.
 * The draft comes from the browser, so each id is checked against this store. What's already
 * gone (or, on a retried save, already written) is skipped.
 */
export async function saveMapChanges(storeId: string, changes: MapChanges): Promise<void> {
  await requireAdmin({ mapStore: storeId });
  const { createdNodes, updatedNodes, deletedNodeIds, createdEdges, deletedEdgeIds, movedVideos } = changes;
  const lists = [createdNodes, updatedNodes, deletedNodeIds, createdEdges, deletedEdgeIds, movedVideos];
  if (!lists.every(Array.isArray) || lists.reduce((sum, list) => sum + list.length, 0) > MAX_MAP_CHANGES) {
    throw new Error("Invalid map changes");
  }
  const [storeNodes, storeEdges, storeVideos] = await Promise.all([
    nodeRepository.findByStore(storeId),
    edgeRepository.findByStore(storeId),
    mapVideoRepository.findByStore(storeId),
  ]);
  const nodeById = new Map(storeNodes.map((n) => [n.id, n]));
  const edgeIds = new Set(storeEdges.map((e) => e.id));
  const videoIds = new Set(storeVideos.map((v) => v.id));
  const deletedNodes = new Set(deletedNodeIds.map(String).filter((id) => nodeById.has(id)));

  const newNodes: MapNode[] = [];
  for (const raw of createdNodes) {
    if (!UUID_PATTERN.test(String(raw?.id))) throw new Error("Invalid map changes");
    if (nodeById.has(raw.id)) continue;
    if (!MAP_NODE_TYPES.includes(raw.type)) throw new Error("Invalid map changes");
    const label = cleanLabel(raw.label) || (raw.type === "department" ? "" : NODE_TYPE_LABELS[raw.type]);
    if (!label) throw new Error("A department needs a name");
    newNodes.push({
      id: raw.id,
      storeId,
      type: raw.type,
      label,
      position: cleanPoint(raw.position),
      zone: String(raw.zone ?? "").trim() || undefined,
      iconKey: String(raw.iconKey ?? "").trim() || undefined,
      area: raw.type === "department" && raw.area ? cleanArea(raw.area) : undefined,
      shelfId: raw.type === "department" && raw.shelfId ? cleanShelfId(raw.shelfId) : undefined,
    });
  }

  const patches: MapNodePatch[] = [];
  for (const raw of updatedNodes) {
    const node = nodeById.get(String(raw?.id));
    if (!node || deletedNodes.has(node.id)) continue;
    const patch: MapNodePatch = { id: node.id };
    if (raw.label !== undefined) {
      patch.label = cleanLabel(raw.label);
      if (!patch.label) throw new Error("A node needs a name");
    }
    if (raw.position !== undefined) patch.position = cleanPoint(raw.position);
    if (raw.area !== undefined) {
      if (node.type !== "department") throw new Error("Only departments have an area");
      patch.area = raw.area === null ? null : cleanArea(raw.area);
    }
    if (raw.shelfId !== undefined) {
      if (node.type !== "department") throw new Error("Only departments share a shelf");
      patch.shelfId = raw.shelfId === null ? null : cleanShelfId(raw.shelfId);
    }
    if (Object.keys(patch).length > 1) patches.push(patch);
  }

  const finalNodeIds = new Set([...storeNodes.map((n) => n.id).filter((id) => !deletedNodes.has(id)), ...newNodes.map((n) => n.id)]);
  const newEdges: MapEdge[] = [];
  for (const raw of createdEdges) {
    if (!UUID_PATTERN.test(String(raw?.id))) throw new Error("Invalid map changes");
    if (edgeIds.has(raw.id)) continue;
    const fromNodeId = String(raw.fromNodeId);
    const toNodeId = String(raw.toNodeId);
    if (fromNodeId === toNodeId || !finalNodeIds.has(fromNodeId) || !finalNodeIds.has(toNodeId)) {
      throw new Error("Invalid map changes");
    }
    newEdges.push({ id: raw.id, storeId, fromNodeId, toNodeId, bidirectional: raw.bidirectional === true });
  }

  await nodeRepository.applyMapChanges(storeId, {
    createdNodes: newNodes,
    updatedNodes: patches,
    deletedNodeIds: [...deletedNodes],
    createdEdges: newEdges,
    deletedEdgeIds: deletedEdgeIds.map(String).filter((id) => edgeIds.has(id)),
    movedVideos: movedVideos
      .filter((v) => videoIds.has(String(v?.id)))
      .map((v) => ({ id: String(v.id), position: cleanPoint(v.position) })),
  });
  await mapMarkRepository.unmark(storeId, [...deletedNodes]);
  revalidatePath(`/admin/stores/${storeId}`);
}

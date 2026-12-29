import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { ClassificationResult } from "@smartroute/core/domain/entities/classification-result";
import type { RouteStop } from "@smartroute/core/domain/entities/route";
import type { ShoppingListItem } from "@smartroute/core/domain/entities/shopping-list";
import type { ShoppingTripItem } from "@smartroute/core/domain/entities/shopping-trip";

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    // Always stored lowercased + trimmed, so a unique index gives us
    // case-insensitive uniqueness without a citext column.
    email: text("email").notNull(),
    // Null for accounts created purely via an OAuth provider (Google) that
    // have never set a password.
    passwordHash: text("password_hash"),
    displayName: text("display_name").notNull(),
    // When the user agreed to the terms of use and privacy policy (/terms,
    // /privacy) at sign-up. Null for accounts created before consent was asked.
    termsAcceptedAt: timestamp("terms_accepted_at", { mode: "string" }),
    createdAt: timestamp("created_at", { mode: "string" }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("users_email_idx").on(table.email)],
);

export const oauthAccounts = pgTable(
  "oauth_accounts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("oauth_accounts_provider_account_idx").on(
      table.provider,
      table.providerAccountId,
    ),
    index("oauth_accounts_user_id_idx").on(table.userId),
  ],
);

// People who log into the admin panel - separate from the app's `users`. The
// owner logs in with ADMIN_PASSWORD and needs no row here.
export const adminUsers = pgTable(
  "admin_users",
  {
    id: text("id").primaryKey(),
    // Lowercased + trimmed, like users.email.
    username: text("username").notNull(),
    passwordHash: text("password_hash").notNull(),
    displayName: text("display_name").notNull(),
    // { sections: AdminSection[], storeIds: string[] } - see admin-permissions.ts.
    permissions: jsonb("permissions").notNull().$type<{ sections: string[]; storeIds: string[] }>(),
    isActive: boolean("is_active").notNull().default(true),
    // Part of the session token: bumping it (password reset) logs out every open session.
    sessionVersion: integer("session_version").notNull().default(1),
    // What an hour of their work costs, in shekels; null = not paid by the hour.
    hourlyRate: doublePrecision("hourly_rate"),
    lastLoginAt: timestamp("last_login_at", { mode: "string" }),
    createdAt: timestamp("created_at", { mode: "string" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "string" }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("admin_users_username_idx").on(table.username)],
);

/**
 * The admin panel's punch clock: one row per stretch of work, from clocking
 * in to clocking out (ended_at null while still working). Rows outlive the
 * admin user - worker_name keeps who it was for paying them.
 */
export const workSessions = pgTable(
  "work_sessions",
  {
    id: text("id").primaryKey(),
    // An admin_users id, or "owner" for the ADMIN_PASSWORD login.
    workerId: text("worker_id").notNull(),
    workerName: text("worker_name").notNull(),
    // The branch worked on; null = general work. The name survives the store's deletion.
    storeId: text("store_id"),
    storeName: text("store_name"),
    startedAt: timestamp("started_at", { mode: "string" }).notNull(),
    endedAt: timestamp("ended_at", { mode: "string" }),
    // The worker's hourly rate (₪) when the session was logged, so raising it later
    // doesn't reprice months already paid. Null = use the worker's current rate.
    hourlyRate: doublePrecision("hourly_rate"),
    // What was worked on: "mapping" | "map_prep" | "other" (WORK_TASK_KINDS);
    // null on rows from before tasks. task_note is the text of an "other" task.
    // Switching task mid-shift closes the row and opens a new one.
    taskKind: text("task_kind"),
    taskNote: text("task_note"),
    // Set when a supervisor corrected the row by hand.
    editedByName: text("edited_by_name"),
    editedAt: timestamp("edited_at", { mode: "string" }),
    createdAt: timestamp("created_at", { mode: "string" }).notNull().defaultNow(),
  },
  (table) => [
    index("work_sessions_worker_started_idx").on(table.workerId, table.startedAt),
    index("work_sessions_started_idx").on(table.startedAt),
    // At most one open session per worker, even with two tabs clocking in at once.
    uniqueIndex("work_sessions_one_open_idx").on(table.workerId).where(sql`${table.endedAt} IS NULL`),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    // Only the SHA-256 of the opaque session token is stored; the raw token
    // lives solely in the user's httpOnly cookie. Lookup is by hash.
    tokenHash: text("token_hash").notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { mode: "string" }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { mode: "string" }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("sessions_token_hash_idx").on(table.tokenHash),
    index("sessions_user_id_idx").on(table.userId),
  ],
);

/**
 * Expo push tokens of signed-in mobile devices, used to send silent
 * "list changed" pushes that refresh the home-screen widget of a shared
 * list's other participants. One row per device; a device that signs into
 * another account moves its row to that user.
 */
/** One row per photo read by the OCR endpoint - counts against the user's daily quota. */
export const ocrRequests = pgTable(
  "ocr_requests",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
  },
  (table) => [index("ocr_requests_user_created_idx").on(table.userId, table.createdAt)],
);

export const pushTokens = pgTable(
  "push_tokens",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    token: text("token").notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "string" }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("push_tokens_token_idx").on(table.token),
    index("push_tokens_user_id_idx").on(table.userId),
  ],
);

/** A phone notification the team sent from the admin panel to a user segment. */
export const adminNotifications = pgTable(
  "admin_notifications",
  {
    id: text("id").primaryKey(),
    // A UserLifecycleStatus ("at_risk", ...), as computed at send time.
    segment: text("segment").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    // Null when sent by the owner login (ADMIN_PASSWORD), which has no admin_users row.
    sentByAdminUserId: text("sent_by_admin_user_id"),
    sentByName: text("sent_by_name").notNull(),
    deviceCount: integer("device_count").notNull(),
    acceptedCount: integer("accepted_count").notNull(),
    // Segment members left out because they got a notification within the last few days.
    skippedRecentCount: integer("skipped_recent_count").notNull().default(0),
    createdAt: timestamp("created_at", { mode: "string" }).notNull().defaultNow(),
  },
  (table) => [index("admin_notifications_created_at_idx").on(table.createdAt)],
);

/** Who a notification went to, and whether they tapped it (reported by the app). */
export const adminNotificationRecipients = pgTable(
  "admin_notification_recipients",
  {
    notificationId: text("notification_id").notNull(),
    userId: text("user_id").notNull(),
    openedAt: timestamp("opened_at", { mode: "string" }),
  },
  (table) => [
    primaryKey({ columns: [table.notificationId, table.userId] }),
    index("admin_notification_recipients_user_id_idx").on(table.userId),
  ],
);

export const households = pgTable("households", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at", { mode: "string" }).notNull().defaultNow(),
});

export const householdMembers = pgTable(
  "household_members",
  {
    id: text("id").primaryKey(),
    householdId: text("household_id").notNull(),
    userId: text("user_id").notNull(),
    role: text("role").notNull(), // "owner" | "member"
    status: text("status").notNull(), // "active" | "pending"
    createdAt: timestamp("created_at", { mode: "string" }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("household_members_household_user_idx").on(table.householdId, table.userId),
    index("household_members_user_id_idx").on(table.userId),
  ],
);

export const householdInvites = pgTable(
  "household_invites",
  {
    id: text("id").primaryKey(),
    householdId: text("household_id").notNull(),
    code: text("code").notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { mode: "string" }).notNull(),
    revokedAt: timestamp("revoked_at", { mode: "string" }),
  },
  (table) => [uniqueIndex("household_invites_code_idx").on(table.code)],
);

export const stores = pgTable("stores", {
  id: text("id").primaryKey(),
  chainId: text("chain_id").notNull(),
  name: text("name").notNull(),
  address: text("address").notNull(),
  city: text("city").notNull(),
  mapImageUrl: text("map_image_url").notNull(),
  mapWidth: doublePrecision("map_width").notNull(),
  mapHeight: doublePrecision("map_height").notNull(),
  isActive: boolean("is_active").notNull(),
  promotionsEnabled: boolean("promotions_enabled").notNull(),
  footstepScale: doublePrecision("footstep_scale").notNull().default(1),
  createdAt: timestamp("created_at", { mode: "string" }).notNull(),
  updatedAt: timestamp("updated_at", { mode: "string" }).notNull(),
});

/** The admin's walkable-floor mask for a store's map image (see packages/core/map/walkable). */
export const storeWalkableMasks = pgTable("store_walkable_masks", {
  storeId: text("store_id").primaryKey(),
  cols: integer("cols").notNull(),
  rows: integer("rows").notNull(),
  rle: jsonb("rle").notNull().$type<number[]>(),
  updatedAt: timestamp("updated_at", { mode: "string" }).notNull(),
});

/**
 * Videos the admin filmed in a store, pinned to a spot on its map. Admin-only reference
 * material: kept apart from map_nodes so they never reach route building or the app.
 */
export const storeMapVideos = pgTable(
  "store_map_videos",
  {
    id: text("id").primaryKey(),
    storeId: text("store_id").notNull(),
    position: jsonb("position").notNull().$type<{ x: number; y: number }>(),
    title: text("title").notNull(),
    videoUrl: text("video_url").notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
  },
  (table) => [index("store_map_videos_store_id_idx").on(table.storeId)],
);

/**
 * Departments the admin checked off as mapped, in the map editor. Admin-only bookkeeping: kept
 * apart from map_nodes so it never reaches route building or the app.
 */
export const mapNodeMarks = pgTable(
  "map_node_marks",
  {
    nodeId: text("node_id").primaryKey(),
    storeId: text("store_id").notNull(),
    markedAt: timestamp("marked_at", { mode: "string" }).notNull(),
  },
  (table) => [index("map_node_marks_store_id_idx").on(table.storeId)],
);

export const mapNodes = pgTable(
  "map_nodes",
  {
    id: text("id").primaryKey(),
    storeId: text("store_id").notNull(),
    type: text("type").notNull(),
    label: text("label").notNull(),
    position: jsonb("position").notNull().$type<{ x: number; y: number }>(),
    zone: text("zone"),
    iconKey: text("icon_key"),
    area: jsonb("area").$type<Array<{ x: number; y: number }>>(),
    // Departments sharing this id are one physical shelf (marked in the map editor).
    shelfId: text("shelf_id"),
  },
  (table) => [index("map_nodes_store_id_idx").on(table.storeId)],
);

export const mapEdges = pgTable(
  "map_edges",
  {
    id: text("id").primaryKey(),
    storeId: text("store_id").notNull(),
    fromNodeId: text("from_node_id").notNull(),
    toNodeId: text("to_node_id").notNull(),
    bidirectional: boolean("bidirectional").notNull(),
  },
  (table) => [index("map_edges_store_id_idx").on(table.storeId)],
);

export const products = pgTable("products", {
  id: text("id").primaryKey(),
  canonicalName: text("canonical_name").notNull(),
  aliases: jsonb("aliases").notNull().$type<string[]>(),
  normalizedAliases: jsonb("normalized_aliases").notNull().$type<string[]>(),
  category: text("category").notNull(),
  department: text("department").notNull(),
  imageUrl: text("image_url"),
  isActive: boolean("is_active").notNull(),
  // Null = generic product; otherwise the one chain (stores.chain_id) selling it.
  chainId: text("chain_id"),
  // Imported from a price file (scripts/catalog): the barcode (retail_items.item_key) the
  // product stands for - one product per barcode, across chains - and where it stands
  // (packages/core/domain/value-objects/shelf-group).
  sourceItemKey: text("source_item_key"),
  shelfGroup: text("shelf_group"),
  // An admin edited an imported product; re-imports leave its name, aliases and group alone.
  manuallyEdited: boolean("manually_edited").notNull().default(false),
}, (table) => [
  uniqueIndex("products_source_item_key_idx").on(table.sourceItemKey).where(sql`${table.sourceItemKey} IS NOT NULL`),
  index("products_shelf_group_idx").on(table.shelfGroup),
]);

export const productListings = pgTable(
  "product_listings",
  {
    id: text("id").primaryKey(),
    productId: text("product_id").notNull(),
    storeId: text("store_id").notNull(),
    nodeId: text("node_id").notNull(),
  },
  (table) => [
    index("product_listings_product_id_idx").on(table.productId),
    index("product_listings_store_id_idx").on(table.storeId),
  ],
);

/**
 * Products a store's price file lists but the store doesn't actually keep on its shelves
 * (marked by the admin while mapping). Not counted as waiting to be placed, skipped when
 * a whole shelf group is placed; placing the product by hand clears the mark.
 */
export const storeExcludedProducts = pgTable(
  "store_excluded_products",
  {
    storeId: text("store_id").notNull(),
    productId: text("product_id").notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.storeId, table.productId] })],
);

export const shoppingLists = pgTable(
  "shopping_lists",
  {
    id: text("id").primaryKey(),
    storeId: text("store_id").notNull(),
    items: jsonb("items").notNull().$type<ShoppingListItem[]>(),
    // Nullable: rows created before this feature simply have none and are only
    // ever looked up by id, never by code.
    shareCode: text("share_code"),
    // Ownership. All null => an anonymous guest list (looked up only by
    // shareCode). ownerUserId set => a registered user's personal list.
    // householdId set => a shared household list (wired in a later phase).
    ownerUserId: text("owner_user_id"),
    householdId: text("household_id"),
    // User-facing name; null falls back to a generated default in the UI.
    name: text("name"),
    // The one list surfaced as "active" for its owner/household. At most one
    // active per owner is enforced in the repository, not by a DB constraint.
    isActive: boolean("is_active").notNull().default(false),
    // A standing list that survives finishing a trip (see ShoppingList.isPinned).
    isPinned: boolean("is_pinned").notNull().default(false),
    // Soft delete - rows are never hard-deleted so completed shopping trips
    // that reference a list id stay resolvable.
    deletedAt: timestamp("deleted_at", { mode: "string" }),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).notNull().defaultNow(),
  },
  (table) => [
    index("shopping_lists_store_id_idx").on(table.storeId),
    uniqueIndex("shopping_lists_share_code_idx").on(table.shareCode),
    index("shopping_lists_owner_user_id_idx").on(table.ownerUserId),
    index("shopping_lists_household_id_idx").on(table.householdId),
  ],
);

export const shoppingTrips = pgTable(
  "shopping_trips",
  {
    id: text("id").primaryKey(),
    userId: text("user_id"),
    householdId: text("household_id"),
    storeId: text("store_id").notNull(),
    storeName: text("store_name").notNull(),
    routeId: text("route_id"),
    shoppingListId: text("shopping_list_id"),
    startedAt: timestamp("started_at", { mode: "string" }).notNull(),
    completedAt: timestamp("completed_at", { mode: "string" }).notNull(),
    items: jsonb("items").notNull().$type<ShoppingTripItem[]>(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull().defaultNow(),
  },
  (table) => [
    index("shopping_trips_user_id_idx").on(table.userId),
    index("shopping_trips_household_id_idx").on(table.householdId),
    // One trip per route; the recorder is safe to call more than once.
    uniqueIndex("shopping_trips_route_id_idx").on(table.routeId),
  ],
);

export const routes = pgTable(
  "routes",
  {
    id: text("id").primaryKey(),
    storeId: text("store_id").notNull(),
    shoppingListId: text("shopping_list_id").notNull(),
    stops: jsonb("stops").notNull().$type<RouteStop[]>(),
    pathNodeIds: jsonb("path_node_ids").notNull().$type<string[]>(),
    checkoutPathNodeIds: jsonb("checkout_path_node_ids").notNull().$type<string[]>(),
    totalDistanceMeters: doublePrecision("total_distance_meters").notNull(),
    backtrackCount: integer("backtrack_count").notNull(),
    unresolvedItemIds: jsonb("unresolved_item_ids").notNull().$type<string[]>(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
  },
  (table) => [
    index("routes_store_id_idx").on(table.storeId),
    index("routes_shopping_list_id_idx").on(table.shoppingListId),
  ],
);

export const promotions = pgTable(
  "promotions",
  {
    id: text("id").primaryKey(),
    chainId: text("chain_id").notNull(),
    storeId: text("store_id"),
    title: text("title").notNull(),
    description: text("description").notNull(),
    imageUrl: text("image_url"),
    attachedNodeId: text("attached_node_id").notNull(),
    isSponsored: boolean("is_sponsored").notNull(),
    isActive: boolean("is_active").notNull(),
    frequencyCapPerSession: integer("frequency_cap_per_session").notNull(),
    startDate: text("start_date"),
    endDate: text("end_date"),
  },
  (table) => [
    index("promotions_chain_id_idx").on(table.chainId),
    index("promotions_store_id_idx").on(table.storeId),
  ],
);

export const classificationCache = pgTable("classification_cache", {
  normalizedKey: text("normalized_key").primaryKey(),
  result: jsonb("result").notNull().$type<ClassificationResult>(),
});

export const analyticsEvents = pgTable(
  "analytics_events",
  {
    id: text("id").primaryKey(),
    type: text("type").notNull(),
    sessionId: text("session_id").notNull(),
    // Set server-side when the request carried a valid user session; null for
    // guests and for rows written before per-user attribution.
    userId: text("user_id"),
    storeId: text("store_id"),
    routeId: text("route_id"),
    payload: jsonb("payload").notNull().$type<Record<string, unknown>>(),
    timestamp: timestamp("timestamp", { mode: "string" }).notNull(),
  },
  (table) => [
    index("analytics_events_session_id_idx").on(table.sessionId),
    index("analytics_events_store_id_idx").on(table.storeId),
    index("analytics_events_route_id_idx").on(table.routeId),
    index("analytics_events_user_id_idx").on(table.userId),
  ],
);

// ---------------------------------------------------------------------------
// Price transparency (חוק קידום התחרות בענף המזון). Chains publish Stores and
// PriceFull files per branch; scripts/prices ingests them for the pilot
// cities. These tables are independent of the NAVIO-mapped `stores`: a retail
// branch links to a mapped store only through `navio_store_id`.
//
// The high-volume tables use integer identity ids (branch_prices is the bulk of
// the data). Anything that must survive dev<->prod copies — SKU links, the
// variant saved on a list item — uses the stable `item_key` text instead.
// ---------------------------------------------------------------------------

export const retailChains = pgTable(
  "retail_chains",
  {
    // Slug, e.g. "shufersal", "rami-levy".
    id: text("id").primaryKey(),
    // The 13-digit ChainID the files carry, e.g. "7290027600007".
    govChainId: text("gov_chain_id").notNull(),
    name: text("name").notNull(),
    // Which portal adapter downloads this chain: "shufersal" | "cerberus" | "carrefour".
    portal: text("portal").notNull(),
    portalConfig: jsonb("portal_config").notNull().$type<Record<string, string>>(),
    // The matching stores.chain_id, when NAVIO has mapped stores of this chain.
    navioChainId: text("navio_chain_id"),
    isEnabled: boolean("is_enabled").notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).notNull(),
  },
  (table) => [uniqueIndex("retail_chains_gov_chain_id_idx").on(table.govChainId)],
);

export const retailBranches = pgTable(
  "retail_branches",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    chainId: text("chain_id").notNull(),
    // StoreID from the files, without leading zeros ("001" -> "1").
    storeCode: text("store_code").notNull(),
    subChainId: text("sub_chain_id"),
    subChainName: text("sub_chain_name"),
    name: text("name").notNull(),
    address: text("address"),
    // <City> as published: usually a CBS settlement code, sometimes a name, "0" or empty.
    cityRaw: text("city_raw"),
    // Resolved CBS settlement code. Comparison only ever happens within one city.
    cityCode: integer("city_code"),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    // "pending" | "ok" | "failed" | "manual"
    geocodeStatus: text("geocode_status").notNull().default("pending"),
    // The address+city string last geocoded; re-geocode only when it changes.
    geocodedAddress: text("geocoded_address"),
    navioStoreId: text("navio_store_id"),
    // False for wholesale / cash&carry branches that shouldn't be offered to shoppers.
    isRetail: boolean("is_retail").notNull().default(true),
    // In a pilot city: prices are ingested and the branch takes part in quotes.
    pricesEnabled: boolean("prices_enabled").notNull().default(false),
    // Timestamp parsed from the PriceFull file name last ingested.
    priceFileAt: timestamp("price_file_at", { mode: "string" }),
    pricesUpdatedAt: timestamp("prices_updated_at", { mode: "string" }),
    // Timestamp parsed from the PromoFull file name last ingested.
    promoFileAt: timestamp("promo_file_at", { mode: "string" }),
    isActive: boolean("is_active").notNull().default(true),
    updatedAt: timestamp("updated_at", { mode: "string" }).notNull(),
  },
  (table) => [
    uniqueIndex("retail_branches_chain_store_idx").on(table.chainId, table.storeCode),
    uniqueIndex("retail_branches_navio_store_id_idx").on(table.navioStoreId),
    index("retail_branches_city_code_idx").on(table.cityCode),
  ],
);

export const retailItems = pgTable(
  "retail_items",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    // The barcode for packaged goods (shared across chains), or "<chainId>:<code>"
    // for chain-internal codes — weighted produce reuses 729000000xxxx codes that
    // mean different things at different chains.
    itemKey: text("item_key").notNull(),
    itemCode: text("item_code").notNull(),
    // Set only for chain-internal codes.
    chainId: text("chain_id"),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    manufacturer: text("manufacturer"),
    quantity: doublePrecision("quantity"),
    unitQty: text("unit_qty"),
    unitOfMeasure: text("unit_of_measure"),
    isWeighted: boolean("is_weighted").notNull(),
    // How many price-enabled branches carry it; ranks refinement options.
    branchCount: integer("branch_count").notNull().default(0),
    updatedAt: timestamp("updated_at", { mode: "string" }).notNull(),
  },
  (table) => [
    uniqueIndex("retail_items_item_key_idx").on(table.itemKey),
    // Needs `CREATE EXTENSION pg_trgm` (drizzle-kit push doesn't create extensions).
    index("retail_items_normalized_name_trgm_idx").using("gin", table.normalizedName.op("gin_trgm_ops")),
  ],
);

export const branchPrices = pgTable(
  "branch_prices",
  {
    branchId: integer("branch_id").notNull(),
    retailItemId: integer("retail_item_id").notNull(),
    priceAgorot: integer("price_agorot").notNull(),
    unitPriceAgorot: integer("unit_price_agorot"),
    priceUpdatedAt: timestamp("price_updated_at", { mode: "string" }),
  },
  (table) => [primaryKey({ columns: [table.branchId, table.retailItemId] })],
);

/**
 * A chain promotion (PromoFull) on one item at one branch, as a deal: min_qty
 * units for price_agorot. Only promotions any shopper gets are kept — no club
 * members, coupons or minimum basket (see prices/promotions.ts). Weighted items
 * are stored per kg (min_qty 1).
 */
export const branchPromotions = pgTable(
  "branch_promotions",
  {
    branchId: integer("branch_id").notNull(),
    retailItemId: integer("retail_item_id").notNull(),
    promotionId: text("promotion_id").notNull(),
    description: text("description").notNull(),
    minQty: integer("min_qty").notNull(),
    priceAgorot: integer("price_agorot").notNull(),
    // Most units sold at the promotion price per purchase; null = no limit.
    maxQty: integer("max_qty"),
    // Israel-local, as published.
    startsAt: timestamp("starts_at", { mode: "string" }).notNull(),
    endsAt: timestamp("ends_at", { mode: "string" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.branchId, table.retailItemId, table.promotionId] })],
);

/** Which concrete SKUs a generic product ("חלב") can mean. Built offline by scripts/prices/link-skus. */
export const productSkuLinks = pgTable(
  "product_sku_links",
  {
    productId: text("product_id").notNull(),
    itemKey: text("item_key").notNull(),
    // "trgm" | "llm" | "manual"
    source: text("source").notNull(),
    score: real("score").notNull(),
    // The standard package a shopper means by default (1L milk, not 200ml chocolate milk).
    isTypical: boolean("is_typical").notNull().default(false),
    // Admin-rejected; kept so re-running the linker doesn't add it back.
    isRejected: boolean("is_rejected").notNull().default(false),
    variantLabel: text("variant_label"),
    updatedAt: timestamp("updated_at", { mode: "string" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.productId, table.itemKey] }),
    index("product_sku_links_item_key_idx").on(table.itemKey),
  ],
);

export const priceIngestRuns = pgTable(
  "price_ingest_runs",
  {
    id: text("id").primaryKey(),
    // "stores" | "prices" | "promos"
    mode: text("mode").notNull(),
    chainId: text("chain_id").notNull(),
    // "running" | "ok" | "failed"
    status: text("status").notNull(),
    files: integer("files").notNull().default(0),
    rowsUpserted: integer("rows_upserted").notNull().default(0),
    rowsDeleted: integer("rows_deleted").notNull().default(0),
    error: text("error"),
    startedAt: timestamp("started_at", { mode: "string" }).notNull(),
    finishedAt: timestamp("finished_at", { mode: "string" }),
  },
  (table) => [index("price_ingest_runs_started_at_idx").on(table.startedAt)],
);

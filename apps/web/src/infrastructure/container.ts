import { ClassificationService } from "@smartroute/core/application/classification/classification-service";
import { dictionaryLayer } from "@smartroute/core/application/classification/layers/dictionary-layer";
import { fuzzyMatchLayer } from "@smartroute/core/application/classification/layers/fuzzy-match-layer";
import { importedAliasLayer } from "@smartroute/core/application/classification/layers/imported-alias-layer";
import { createLlmFallbackLayer } from "@smartroute/core/application/classification/layers/llm-fallback-layer";
import { normalizationLayer } from "@smartroute/core/application/classification/layers/normalization-layer";
import { AnthropicClassifier } from "./llm/anthropic-classifier";
import { PgAdminUserRepository } from "./repositories/postgres/pg-admin-user-repository";
import { PgAnalyticsRepository } from "./repositories/postgres/pg-analytics-repository";
import { PgBranchLocationRepository } from "./repositories/postgres/pg-branch-location-repository";
import { PgCatalogAdminRepository } from "./repositories/postgres/pg-catalog-admin-repository";
import { PgImportedCatalogRepository } from "./repositories/postgres/pg-imported-catalog-repository";
import { PgClassificationCacheRepository } from "./repositories/postgres/pg-classification-cache-repository";
import { PgEdgeRepository } from "./repositories/postgres/pg-edge-repository";
import { PgHouseholdRepository } from "./repositories/postgres/pg-household-repository";
import { PgNodeRepository } from "./repositories/postgres/pg-node-repository";
import { PgOcrUsageRepository } from "./repositories/postgres/pg-ocr-usage-repository";
import { PgPriceRepository } from "./repositories/postgres/pg-price-repository";
import { PgProductListingRepository } from "./repositories/postgres/pg-product-listing-repository";
import { PgProductRepository } from "./repositories/postgres/pg-product-repository";
import { PgPromotionRepository } from "./repositories/postgres/pg-promotion-repository";
import { PgPushTokenRepository } from "./repositories/postgres/pg-push-token-repository";
import { PgAdminNotificationRepository } from "./repositories/postgres/pg-admin-notification-repository";
import { PgRouteRepository } from "./repositories/postgres/pg-route-repository";
import { PgSessionRepository } from "./repositories/postgres/pg-session-repository";
import { PgShoppingListRepository } from "./repositories/postgres/pg-shopping-list-repository";
import { PgShoppingTripRepository } from "./repositories/postgres/pg-shopping-trip-repository";
import { PgStoreRepository } from "./repositories/postgres/pg-store-repository";
import { PgUserAdminRepository } from "./repositories/postgres/pg-user-admin-repository";
import { PgUserRepository } from "./repositories/postgres/pg-user-repository";
import { PgMapMarkRepository } from "./repositories/postgres/pg-map-mark-repository";
import { PgMapVideoRepository } from "./repositories/postgres/pg-map-video-repository";
import { PgWalkableMapRepository } from "./repositories/postgres/pg-walkable-map-repository";
import { PgWorkSessionRepository } from "./repositories/postgres/pg-work-session-repository";

/**
 * Composition root: the single place infrastructure implementations are
 * wired to the interfaces the application layer depends on. Swapping
 * persistence backends means swapping the repository instances constructed
 * here - no application/presentation code changes.
 */
export const storeRepository = new PgStoreRepository();
export const nodeRepository = new PgNodeRepository();
export const edgeRepository = new PgEdgeRepository();
export const productRepository = new PgProductRepository();
export const productListingRepository = new PgProductListingRepository();
export const catalogAdminRepository = new PgCatalogAdminRepository();
export const importedCatalogRepository = new PgImportedCatalogRepository();
export const shoppingListRepository = new PgShoppingListRepository();
export const shoppingTripRepository = new PgShoppingTripRepository();
export const routeRepository = new PgRouteRepository();
export const promotionRepository = new PgPromotionRepository();
export const classificationCacheRepository = new PgClassificationCacheRepository();
export const analyticsRepository = new PgAnalyticsRepository();
export const userRepository = new PgUserRepository();
export const sessionRepository = new PgSessionRepository();
export const householdRepository = new PgHouseholdRepository();
export const userAdminRepository = new PgUserAdminRepository();
export const pushTokenRepository = new PgPushTokenRepository();
export const adminNotificationRepository = new PgAdminNotificationRepository();
export const walkableMapRepository = new PgWalkableMapRepository();
export const mapVideoRepository = new PgMapVideoRepository();
export const mapMarkRepository = new PgMapMarkRepository();
export const ocrUsageRepository = new PgOcrUsageRepository();
export const priceRepository = new PgPriceRepository();
export const branchLocationRepository = new PgBranchLocationRepository();
export const adminUserRepository = new PgAdminUserRepository();
export const workSessionRepository = new PgWorkSessionRepository();

const llmClassifier = new AnthropicClassifier();

export const classificationService = new ClassificationService(
  [dictionaryLayer, normalizationLayer, importedAliasLayer, fuzzyMatchLayer, createLlmFallbackLayer(llmClassifier)],
  classificationCacheRepository,
  productRepository,
  importedCatalogRepository,
);

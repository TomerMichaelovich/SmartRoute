/** What the map editor accepts as a store's map image (photo, floorplan or drawing). */
export const MAP_IMAGE_CONTENT_TYPE_BY_EXTENSION: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
};
export const MAP_IMAGE_EXTENSIONS = Object.keys(MAP_IMAGE_CONTENT_TYPE_BY_EXTENSION);
export const MAP_IMAGE_CONTENT_TYPES = [...new Set(Object.values(MAP_IMAGE_CONTENT_TYPE_BY_EXTENSION))];
export const MAP_IMAGE_MAX_BYTES = 50 * 1024 * 1024;

/**
 * A store's map image is always `stores/{storeId}.{ext}`, so a re-upload overwrites the previous
 * file instead of piling up orphans.
 */
export function mapImagePath(storeId: string, ext: string): string {
  return `stores/${storeId}.${ext}`;
}

/** The extension when `pathname` is one of this store's map-image paths, otherwise null. */
export function mapImageExtension(storeId: string, pathname: string): string | null {
  const prefix = `stores/${storeId}.`;
  if (!pathname.startsWith(prefix)) return null;
  const ext = pathname.slice(prefix.length);
  return MAP_IMAGE_EXTENSIONS.includes(ext) ? ext : null;
}

import { type HandleUploadBody, handleUpload } from "@vercel/blob/client";
import { MAP_IMAGE_CONTENT_TYPES, MAP_IMAGE_MAX_BYTES, mapImageExtension } from "@/src/presentation/map-image";
import { requireAdmin } from "@/src/presentation/auth/admin";

// A detailed map image easily passes Vercel's 4.5MB request-body limit for functions, so the
// browser uploads it straight to Vercel Blob. This route only hands out the short-lived upload
// token, to admins who may map this store, and only for this store's own map-image path. The
// editor then points the store at the image itself (no upload-completed webhook is used).
export async function POST(request: Request, { params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  try {
    await requireAdmin({ mapStore: storeId });
  } catch {
    return new Response("Unauthorized", { status: 401 });
  }

  const body = (await request.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!mapImageExtension(storeId, pathname)) throw new Error("Invalid upload path");
        return {
          allowedContentTypes: MAP_IMAGE_CONTENT_TYPES,
          maximumSizeInBytes: MAP_IMAGE_MAX_BYTES,
          addRandomSuffix: false,
          allowOverwrite: true,
        };
      },
    });
    return Response.json(result);
  } catch (error) {
    console.error("Map image upload token failed:", error);
    return Response.json({ error: (error as Error).message }, { status: 400 });
  }
}

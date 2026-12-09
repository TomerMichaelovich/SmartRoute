"use client";

import { useRef, useState } from "react";
import { upload } from "@vercel/blob/client";
import {
  MAP_IMAGE_CONTENT_TYPE_BY_EXTENSION,
  MAP_IMAGE_EXTENSIONS,
  MAP_IMAGE_MAX_BYTES,
  mapImagePath,
} from "@/src/presentation/map-image";

const MAX_MB = Math.round(MAP_IMAGE_MAX_BYTES / (1024 * 1024));

/**
 * Picks the store's map image and uploads it straight from the browser to Blob (with progress),
 * then points the store at it. Every failure ends in a message the admin can act on.
 */
export function MapImageUploadButton({
  storeId,
  hasImage,
  setStoreMapImage,
}: {
  storeId: string;
  hasImage: boolean;
  setStoreMapImage: (imageUrl: string) => Promise<void>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const uploading = progress !== null;

  async function handleFile(file: File) {
    const ext = (file.name.split(".").pop() ?? "").toLowerCase();
    if (!MAP_IMAGE_EXTENSIONS.includes(ext)) {
      setError("רק תמונות PNG, JPG, WebP, GIF או SVG");
      return;
    }
    if (file.size > MAP_IMAGE_MAX_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      setError(`הקובץ שוקל ${sizeMb}MB - המקסימום הוא ${MAX_MB}MB. נסו לשמור אותו כ-WebP או JPG.`);
      return;
    }
    setError(null);
    setProgress(0);

    let imageUrl: string;
    try {
      const blob = await upload(mapImagePath(storeId, ext), file, {
        access: "public",
        handleUploadUrl: `/admin/stores/${storeId}/map-image-upload`,
        contentType: MAP_IMAGE_CONTENT_TYPE_BY_EXTENSION[ext],
        onUploadProgress: ({ percentage }) => setProgress(percentage),
      });
      imageUrl = blob.url;
    } catch (e) {
      console.error(e);
      setError(`העלאת התמונה נכשלה: ${e instanceof Error ? e.message : String(e)}`);
      setProgress(null);
      return;
    }

    try {
      await setStoreMapImage(imageUrl);
    } catch (e) {
      // Server Action errors reach the browser without their message in production.
      console.error(e);
      setError("התמונה הועלתה אבל שמירתה בחנות נכשלה - נסו שוב");
    } finally {
      setProgress(null);
    }
  }

  return (
    <div className="flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-3 py-1">
      <input
        ref={inputRef}
        type="file"
        accept={`${MAP_IMAGE_EXTENSIONS.map((ext) => `.${ext}`).join(",")},image/*`}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void handleFile(file);
        }}
      />
      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        className="text-sm font-medium text-cyan-700 hover:underline disabled:text-neutral-400 disabled:no-underline"
      >
        {uploading ? `מעלה תמונה... ${Math.round(progress)}%` : hasImage ? "החלף תמונת מפה" : "העלה תמונת מפה"}
      </button>
      {error && (
        <span role="alert" className="flex items-center gap-1 text-xs text-red-600">
          {error}
          <button type="button" onClick={() => setError(null)} aria-label="סגירת ההודעה" className="font-bold">
            ×
          </button>
        </span>
      )}
    </div>
  );
}

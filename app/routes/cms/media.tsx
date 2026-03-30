import { useState, useRef } from "react";
import type { Route } from "./+types/media";
import { useRevalidator } from "react-router";
import type { Media } from "~/types";
import { requireAuth } from "~/lib/auth";
import { apiFetch } from "~/lib/api-client";

export async function loader({ request, context }: Route.LoaderArgs) {
  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  if (!jwtSecret) {
    throw new Response("Server configuration error", { status: 500 });
  }

  let tenantId: string;
  try {
    const { user } = await requireAuth(request, jwtSecret);
    tenantId = user.tenantId;
  } catch (error) {
    if (error instanceof Response) throw error;
    throw new Response("Unauthorized", { status: 401 });
  }

  const db = context.cloudflare.env.DB;
  const result = await db
    .prepare("SELECT * FROM media WHERE tenant_id = ? ORDER BY created_at DESC")
    .bind(tenantId)
    .all<Media>();
  return { media: result.results };
}

export default function MediaLibrary({ loaderData }: Route.ComponentProps) {
  const { media } = loaderData;
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const revalidator = useRevalidator();

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    setUploading(true);
    setStorageWarning(null);
    try {
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append("file", file);

        const response = await apiFetch("/api/media/upload", {
          method: "POST",
          body: formData,
        });

        if (!response.ok) {
          const error = await response.json();
          alert(`Failed to upload ${file.name}: ${error.error}`);
        } else {
          // Check for storage warning header
          const warning = response.headers.get("X-Storage-Warning");
          if (warning) {
            setStorageWarning(warning);
          }
        }
      }
      revalidator.revalidate();
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string, filename: string) => {
    if (!confirm(`Delete "${filename}"?`)) return;

    const response = await apiFetch(`/api/media/${id}/delete`, {
      method: "DELETE",
    });

    if (response.ok) {
      revalidator.revalidate();
    } else {
      const error = await response.json();
      alert(`Failed to delete: ${error.error}`);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    handleUpload(e.dataTransfer.files);
  };

  return (
    <div className="p-8">
      {/* Storage Warning Banner */}
      {storageWarning && (
        <div
          className={`mb-6 rounded-lg border p-4 flex items-start gap-3 ${
            storageWarning === "over_limit"
              ? "bg-red-50 border-red-200 text-red-800"
              : "bg-yellow-50 border-yellow-200 text-yellow-800"
          }`}
        >
          <svg
            className="w-5 h-5 mt-0.5 flex-shrink-0"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
          <div className="flex-1">
            <p className="font-medium">
              {storageWarning === "over_limit"
                ? "Storage Limit Exceeded"
                : "Storage Limit Warning"}
            </p>
            <p className="text-sm mt-1">
              {storageWarning === "over_limit"
                ? "You have exceeded your storage quota. Please delete some files or contact support to upgrade your plan."
                : "You are approaching your storage quota (over 80% used). Consider deleting unused files or upgrading your plan."}
            </p>
          </div>
          <button
            onClick={() => setStorageWarning(null)}
            className="text-current hover:opacity-70 transition-opacity"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>
      )}

      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-900">Media Library</h1>
        <p className="text-slate-500 mt-1">
          Upload and manage your images and videos
        </p>
      </div>

      {/* Upload Zone */}
      <div
        className={`mb-6 border-2 border-dashed rounded-xl p-8 text-center transition-all ${
          dragOver
            ? "border-slate-400 bg-slate-100"
            : "border-slate-300 hover:border-slate-400 bg-white"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm"
          className="hidden"
          onChange={(e) => handleUpload(e.target.files)}
        />
        <div className="flex flex-col items-center">
          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-3">
            <svg
              className="w-6 h-6 text-slate-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
              />
            </svg>
          </div>
          <p className="text-slate-900 font-medium mb-1">
            {uploading ? "Uploading..." : "Drop files here"}
          </p>
          <p className="text-slate-500 text-sm mb-3">
            JPEG, PNG, WebP, GIF, MP4, WebM (max 50MB)
          </p>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white rounded-lg text-sm font-medium transition-colors"
          >
            {uploading ? "Uploading..." : "Browse Files"}
          </button>
        </div>
      </div>

      {/* Media Grid */}
      {media.length === 0 ? (
        <div className="text-center py-16">
          <svg
            className="w-12 h-12 mx-auto mb-3 text-slate-300"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
          <p className="text-slate-900 font-medium">No media files yet</p>
          <p className="text-slate-500 text-sm">
            Upload images or videos to get started
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {media.map((item) => (
            <MediaCard key={item.id} media={item} onDelete={handleDelete} />
          ))}
        </div>
      )}
    </div>
  );
}

function MediaCard({
  media,
  onDelete,
}: {
  media: Media;
  onDelete: (id: string, filename: string) => void;
}) {
  const mediaUrl = `/api/media/file/${media.r2_object_key}`;

  return (
    <div className="group relative bg-white rounded-lg overflow-hidden border border-slate-200 hover:border-slate-300 hover:shadow-sm transition-all">
      {/* Thumbnail */}
      <div className="aspect-video bg-slate-100 flex items-center justify-center">
        {media.type === "image" ? (
          <img
            src={mediaUrl}
            alt={media.filename}
            className="w-full h-full object-cover"
          />
        ) : (
          <video
            src={mediaUrl}
            className="w-full h-full object-cover"
            muted
            preload="metadata"
          />
        )}
      </div>

      {/* Info */}
      <div className="p-3">
        <p
          className="text-sm font-medium text-slate-900 truncate"
          title={media.filename}
        >
          {media.filename}
        </p>
        <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
          <span
            className={`px-1.5 py-0.5 rounded ${media.type === "video" ? "bg-purple-100 text-purple-600" : "bg-blue-100 text-blue-600"}`}
          >
            {media.type}
          </span>
          <span>{formatBytes(media.size_bytes)}</span>
        </div>
      </div>

      {/* Delete button */}
      <button
        onClick={() => onDelete(media.id, media.filename)}
        className="absolute top-2 right-2 w-7 h-7 bg-white/90 hover:bg-red-500 hover:text-white text-slate-600 border border-slate-200 hover:border-red-500 rounded-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all"
      >
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
          />
        </svg>
      </button>

      {/* Play icon for videos */}
      {media.type === "video" && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-10 h-10 rounded-full bg-black/40 flex items-center justify-center">
            <svg
              className="w-5 h-5 text-white ml-0.5"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
        </div>
      )}
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

import { useState, useEffect } from "react";
import type { Route } from "./+types/playlists.$id";
import { Link, useNavigate, useRevalidator } from "react-router";
import { getPlaylistWithItems, listMedia } from "~/lib/db";
import type { Media, PlaylistItemWithMedia } from "~/types";
import { requireAuth } from "~/lib/auth";

export async function loader({ params, request, context }: Route.LoaderArgs) {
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
  const playlist = await getPlaylistWithItems(db, params.id, tenantId);

  if (!playlist) {
    throw new Response("Playlist not found", { status: 404 });
  }

  const media = await listMedia(db, tenantId);

  return { playlist, media };
}

export default function PlaylistEditor({ loaderData }: Route.ComponentProps) {
  const { playlist, media } = loaderData;
  const navigate = useNavigate();
  const revalidator = useRevalidator();

  const [name, setName] = useState(playlist.name);
  const [items, setItems] = useState<PlaylistItemWithMedia[]>(playlist.items);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  // Check if changes were made
  const hasChanges =
    name !== playlist.name ||
    JSON.stringify(
      items.map((i) => ({
        media_id: i.media_id,
        duration_seconds: i.duration_seconds,
        position: i.position,
      }))
    ) !==
      JSON.stringify(
        playlist.items.map((i) => ({
          media_id: i.media_id,
          duration_seconds: i.duration_seconds,
          position: i.position,
        }))
      );

  const handleSave = async () => {
    setSaving(true);
    try {
      // Update name if changed
      if (name !== playlist.name) {
        await fetch(`/api/playlists/${playlist.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        });
      }

      // Update items
      await fetch(`/api/playlists/${playlist.id}/items`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((item, index) => ({
            media_id: item.media_id,
            duration_seconds: item.duration_seconds,
            position: index,
          })),
        }),
      });

      revalidator.revalidate();
    } catch (error) {
      alert("Failed to save playlist");
    } finally {
      setSaving(false);
    }
  };

  const addMedia = (mediaItem: Media) => {
    const newItem: PlaylistItemWithMedia = {
      id: `temp-${Date.now()}`,
      playlist_id: playlist.id,
      media_id: mediaItem.id,
      duration_seconds: mediaItem.type === "video" ? 0 : 10, // 0 for video means play full duration
      position: items.length,
      media: mediaItem,
    };
    setItems([...items, newItem]);
    setShowMediaPicker(false);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const updateDuration = (index: number, duration: number) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], duration_seconds: duration };
    setItems(newItems);
  };

  const handleDragStart = (index: number) => {
    setDragIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (dragIndex === null || dragIndex === index) return;

    const newItems = [...items];
    const [removed] = newItems.splice(dragIndex, 1);
    newItems.splice(index, 0, removed);
    setItems(newItems);
    setDragIndex(index);
  };

  const handleDragEnd = () => {
    setDragIndex(null);
  };

  // Filter out media already in playlist for the picker
  const availableMedia = media.filter(
    (m) => !items.some((i) => i.media_id === m.id)
  );

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Link
            to="/cms/playlists"
            className="w-10 h-10 bg-gray-800 hover:bg-gray-700 rounded-lg flex items-center justify-center transition-colors"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </Link>
          <div>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="text-3xl font-bold bg-transparent border-none focus:outline-none focus:ring-2 focus:ring-blue-500 rounded px-2 -mx-2"
            />
            <p className="text-gray-400 mt-1">{items.length} items</p>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => setShowMediaPicker(true)}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg font-medium transition-colors flex items-center gap-2"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 6v6m0 0v6m0-6h6m-6 0H6"
              />
            </svg>
            Add Media
          </button>
          <button
            onClick={handleSave}
            disabled={!hasChanges || saving}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg font-medium transition-colors flex items-center gap-2"
          >
            {saving ? (
              <>
                <svg
                  className="w-5 h-5 animate-spin"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                  />
                </svg>
                Saving...
              </>
            ) : (
              <>
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
                Save
              </>
            )}
          </button>
        </div>
      </div>

      {/* Playlist Items */}
      {items.length === 0 ? (
        <div className="text-center py-16 text-gray-400 bg-gray-800 rounded-xl border border-gray-700">
          <svg
            className="w-16 h-16 mx-auto mb-4 opacity-50"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
            />
          </svg>
          <p className="text-lg">This playlist is empty</p>
          <p className="text-sm mb-4">Add some media to get started</p>
          <button
            onClick={() => setShowMediaPicker(true)}
            className="px-6 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition-colors"
          >
            Add Media
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item, index) => (
            <div
              key={item.id}
              draggable
              onDragStart={() => handleDragStart(index)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDragEnd={handleDragEnd}
              className={`flex items-center gap-4 p-4 bg-gray-800 rounded-lg border border-gray-700 hover:border-gray-600 transition-all cursor-move ${
                dragIndex === index ? "opacity-50" : ""
              }`}
            >
              {/* Drag handle */}
              <div className="text-gray-500">
                <svg
                  className="w-5 h-5"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="M8 6h2v2H8V6zm6 0h2v2h-2V6zM8 11h2v2H8v-2zm6 0h2v2h-2v-2zm-6 5h2v2H8v-2zm6 0h2v2h-2v-2z" />
                </svg>
              </div>

              {/* Position number */}
              <span className="w-8 h-8 bg-gray-700 rounded-lg flex items-center justify-center text-sm font-medium">
                {index + 1}
              </span>

              {/* Thumbnail */}
              <div className="w-20 h-12 bg-gray-900 rounded overflow-hidden flex-shrink-0">
                {item.media.type === "image" ? (
                  <img
                    src={`/api/media/file/${item.media.r2_object_key}`}
                    alt={item.media.filename}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <video
                    src={`/api/media/file/${item.media.r2_object_key}`}
                    className="w-full h-full object-cover"
                    muted
                    preload="metadata"
                  />
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{item.media.filename}</p>
                <span
                  className={`text-xs px-1.5 py-0.5 rounded ${
                    item.media.type === "video"
                      ? "bg-purple-500/20 text-purple-400"
                      : "bg-blue-500/20 text-blue-400"
                  }`}
                >
                  {item.media.type}
                </span>
              </div>

              {/* Duration */}
              <div className="flex items-center gap-2">
                <label className="text-sm text-gray-400">Duration:</label>
                <input
                  type="number"
                  min={item.media.type === "video" ? 0 : 1}
                  value={item.duration_seconds}
                  onChange={(e) =>
                    updateDuration(index, parseInt(e.target.value) || 0)
                  }
                  className="w-20 px-2 py-1 bg-gray-700 border border-gray-600 rounded focus:outline-none focus:border-blue-500 text-center"
                />
                <span className="text-sm text-gray-400">
                  {item.media.type === "video" && item.duration_seconds === 0
                    ? "Full"
                    : "sec"}
                </span>
              </div>

              {/* Remove button */}
              <button
                onClick={() => removeItem(index)}
                className="w-8 h-8 bg-red-500/20 hover:bg-red-500/40 text-red-400 rounded-lg flex items-center justify-center"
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
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Media Picker Modal */}
      {showMediaPicker && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-gray-800 rounded-xl p-6 w-full max-w-3xl max-h-[80vh] border border-gray-700 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">Add Media</h2>
              <button
                onClick={() => setShowMediaPicker(false)}
                className="w-8 h-8 bg-gray-700 hover:bg-gray-600 rounded-lg flex items-center justify-center"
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
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            {availableMedia.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <p>No media available</p>
                <Link to="/cms/media" className="text-blue-400 hover:underline">
                  Upload some media first
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-3 overflow-auto flex-1">
                {availableMedia.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => addMedia(m)}
                    className="bg-gray-700 rounded-lg overflow-hidden hover:ring-2 hover:ring-blue-500 transition-all text-left"
                  >
                    <div className="aspect-video bg-gray-900">
                      {m.type === "image" ? (
                        <img
                          src={`/api/media/file/${m.r2_object_key}`}
                          alt={m.filename}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <video
                          src={`/api/media/file/${m.r2_object_key}`}
                          className="w-full h-full object-cover"
                          muted
                          preload="metadata"
                        />
                      )}
                    </div>
                    <div className="p-2">
                      <p className="text-sm truncate">{m.filename}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

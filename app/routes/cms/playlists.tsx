import { useState } from "react";
import type { Route } from "./+types/playlists";
import { Link, useRevalidator } from "react-router";
import type { Playlist } from "~/types";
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
    .prepare(
      `
    SELECT p.*, COUNT(pi.id) as item_count
    FROM playlists p
    LEFT JOIN playlist_items pi ON p.id = pi.playlist_id
    WHERE p.tenant_id = ?
    GROUP BY p.id
    ORDER BY p.created_at DESC
  `,
    )
    .bind(tenantId)
    .all<Playlist & { item_count: number }>();

  return { playlists: result.results };
}

export default function Playlists({ loaderData }: Route.ComponentProps) {
  const { playlists } = loaderData;
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const revalidator = useRevalidator();

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const response = await apiFetch("/api/playlists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName.trim() }),
    });

    if (response.ok) {
      setNewName("");
      setCreating(false);
      revalidator.revalidate();
    } else {
      const error = await response.json();
      alert(`Failed to create playlist: ${error.error}`);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (
      !confirm(
        `Delete playlist "${name}"? This will not delete the media files.`,
      )
    )
      return;

    const response = await apiFetch(`/api/playlists/${id}`, {
      method: "DELETE",
    });

    if (response.ok) {
      revalidator.revalidate();
    } else {
      const error = await response.json();
      alert(`Failed to delete: ${error.error}`);
    }
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Playlists</h1>
          <p className="text-slate-500 mt-1">
            Create and manage content playlists
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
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
              d="M12 6v6m0 0v6m0-6h6m-6 0H6"
            />
          </svg>
          Create Playlist
        </button>
      </div>

      {/* Create Modal */}
      {creating && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">
              Create Playlist
            </h2>
            <form onSubmit={handleCreate}>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Playlist name"
                className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                autoFocus
              />
              <div className="flex gap-3 mt-4">
                <button
                  type="button"
                  onClick={() => {
                    setNewName("");
                    setCreating(false);
                  }}
                  className="flex-1 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-medium transition-colors"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Playlists Grid */}
      {playlists.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-slate-200">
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
              d="M4 6h16M4 10h16M4 14h16M4 18h16"
            />
          </svg>
          <p className="text-slate-900 font-medium">No playlists yet</p>
          <p className="text-slate-500 text-sm">
            Create a playlist to organize your content
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {playlists.map((playlist) => (
            <PlaylistCard
              key={playlist.id}
              playlist={playlist}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function PlaylistCard({
  playlist,
  onDelete,
}: {
  playlist: Playlist & { item_count: number };
  onDelete: (id: string, name: string) => void;
}) {
  return (
    <div className="group bg-white rounded-xl p-5 border border-slate-200 hover:border-slate-300 hover:shadow-sm transition-all">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <Link
            to={`/cms/playlists/${playlist.id}`}
            className="text-lg font-medium text-slate-900 hover:text-slate-600 transition-colors"
          >
            {playlist.name}
          </Link>
          <div className="flex items-center gap-3 mt-1.5 text-sm text-slate-500">
            <span className="flex items-center gap-1">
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
                  d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
              {playlist.item_count} items
            </span>
            <span>•</span>
            <span>{new Date(playlist.updated_at).toLocaleDateString()}</span>
          </div>
        </div>

        <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
          <Link
            to={`/cms/playlists/${playlist.id}`}
            className="w-8 h-8 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg flex items-center justify-center transition-colors"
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
                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
              />
            </svg>
          </Link>
          <button
            onClick={() => onDelete(playlist.id, playlist.name)}
            className="w-8 h-8 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg flex items-center justify-center transition-colors"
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
        </div>
      </div>
    </div>
  );
}

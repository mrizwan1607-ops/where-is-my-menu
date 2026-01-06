import { useState } from "react";
import type { Route } from "./+types/screens";
import { Link, useRevalidator } from "react-router";
import type { Screen, Playlist } from "~/types";
import { requireAuth } from "~/lib/auth";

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

  const [screensResult, playlistsResult] = await Promise.all([
    db
      .prepare(
        `
      SELECT s.*, p.name as playlist_name
      FROM screens s
      LEFT JOIN playlists p ON s.assigned_playlist_id = p.id
      WHERE s.tenant_id = ?
      ORDER BY s.created_at DESC
    `
      )
      .bind(tenantId)
      .all<Screen & { playlist_name: string | null }>(),
    db
      .prepare("SELECT * FROM playlists WHERE tenant_id = ? ORDER BY name")
      .bind(tenantId)
      .all<Playlist>(),
  ]);

  return {
    screens: screensResult.results,
    playlists: playlistsResult.results,
  };
}

export default function Screens({ loaderData }: Route.ComponentProps) {
  const { screens, playlists } = loaderData;
  const revalidator = useRevalidator();
  const [editingScreen, setEditingScreen] = useState<string | null>(null);

  const handleAssignPlaylist = async (
    screenId: string,
    playlistId: string | null
  ) => {
    const response = await fetch(`/api/screens/${screenId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assigned_playlist_id: playlistId }),
    });

    if (response.ok) {
      revalidator.revalidate();
      setEditingScreen(null);
    } else {
      const error = await response.json();
      alert(`Failed to update screen: ${error.error}`);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete screen "${name}"?`)) return;

    const response = await fetch(`/api/screens/${id}`, {
      method: "DELETE",
    });

    if (response.ok) {
      revalidator.revalidate();
    } else {
      const error = await response.json();
      alert(`Failed to delete: ${error.error}`);
    }
  };

  const handleRename = async (screenId: string, newName: string) => {
    const response = await fetch(`/api/screens/${screenId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName }),
    });

    if (response.ok) {
      revalidator.revalidate();
    }
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold">Screens</h1>
          <p className="text-gray-400 mt-2">Manage your connected displays</p>
        </div>
        <Link
          to="/cms/pair"
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition-colors flex items-center gap-2"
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
              d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
            />
          </svg>
          Pair New Screen
        </Link>
      </div>

      {/* Screens Grid */}
      {screens.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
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
              d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
            />
          </svg>
          <p className="text-lg">No screens connected</p>
          <p className="text-sm mb-4">
            Open the player on a display and pair it
          </p>
          <Link
            to="/cms/pair"
            className="px-6 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition-colors inline-block"
          >
            Pair a Screen
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {screens.map((screen) => (
            <ScreenCard
              key={screen.id}
              screen={screen}
              playlists={playlists}
              isEditing={editingScreen === screen.id}
              onEdit={() => setEditingScreen(screen.id)}
              onCancelEdit={() => setEditingScreen(null)}
              onAssignPlaylist={(playlistId) =>
                handleAssignPlaylist(screen.id, playlistId)
              }
              onDelete={() => handleDelete(screen.id, screen.name)}
              onRename={(name) => handleRename(screen.id, name)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ScreenCard({
  screen,
  playlists,
  isEditing,
  onEdit,
  onCancelEdit,
  onAssignPlaylist,
  onDelete,
  onRename,
}: {
  screen: Screen & { playlist_name: string | null };
  playlists: Playlist[];
  isEditing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onAssignPlaylist: (playlistId: string | null) => void;
  onDelete: () => void;
  onRename: (name: string) => void;
}) {
  const [name, setName] = useState(screen.name);
  const isOnline = screen.status === "online";

  return (
    <div className="bg-gray-800 rounded-xl p-6 border border-gray-700 hover:border-gray-600 transition-all">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div
            className={`w-3 h-3 rounded-full ${isOnline ? "bg-green-500 animate-pulse" : "bg-gray-500"}`}
          />
          {isEditing ? (
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => {
                if (name !== screen.name && name.trim()) {
                  onRename(name.trim());
                }
              }}
              className="text-lg font-semibold bg-gray-700 border border-gray-600 rounded px-2 py-1 focus:outline-none focus:border-blue-500"
              autoFocus
            />
          ) : (
            <h3 className="text-lg font-semibold">{screen.name}</h3>
          )}
        </div>
        <span
          className={`text-xs px-2 py-1 rounded-full ${
            isOnline
              ? "bg-green-500/20 text-green-400"
              : "bg-gray-600 text-gray-400"
          }`}
        >
          {isOnline ? "Online" : "Offline"}
        </span>
      </div>

      {/* Playlist Assignment */}
      <div className="mb-4">
        <label className="text-sm text-gray-400 block mb-2">
          Assigned Playlist
        </label>
        {isEditing ? (
          <select
            value={screen.assigned_playlist_id || ""}
            onChange={(e) => onAssignPlaylist(e.target.value || null)}
            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-blue-500"
          >
            <option value="">No playlist</option>
            {playlists.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        ) : (
          <p className={screen.playlist_name ? "text-white" : "text-gray-500"}>
            {screen.playlist_name || "No playlist assigned"}
          </p>
        )}
      </div>

      {/* Last seen */}
      {screen.last_ping && (
        <p className="text-sm text-gray-400 mb-4">
          Last seen: {new Date(screen.last_ping).toLocaleString()}
        </p>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        {isEditing ? (
          <button
            onClick={onCancelEdit}
            className="flex-1 px-3 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm font-medium transition-colors"
          >
            Done
          </button>
        ) : (
          <button
            onClick={onEdit}
            className="flex-1 px-3 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm font-medium transition-colors"
          >
            Edit
          </button>
        )}
        <button
          onClick={onDelete}
          className="px-3 py-2 bg-red-500/20 hover:bg-red-500/40 text-red-400 rounded-lg text-sm font-medium transition-colors"
        >
          Delete
        </button>
      </div>
    </div>
  );
}

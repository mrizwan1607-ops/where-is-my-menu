import { useState } from "react";
import type { Route } from "./+types/screens";
import { Link, useRevalidator } from "react-router";
import type { Screen, Playlist } from "~/types";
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

  const [screensResult, playlistsResult] = await Promise.all([
    db
      .prepare(
        `
      SELECT s.*, p.name as playlist_name
      FROM screens s
      LEFT JOIN playlists p ON s.assigned_playlist_id = p.id
      WHERE s.tenant_id = ?
      ORDER BY s.created_at DESC
    `,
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
    playlistId: string | null,
  ) => {
    const response = await apiFetch(`/api/screens/${screenId}`, {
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

    const response = await apiFetch(`/api/screens/${id}`, {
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
    const response = await apiFetch(`/api/screens/${screenId}`, {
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
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Screens</h1>
          <p className="text-slate-500 mt-1">Manage your connected displays</p>
        </div>
        <Link
          to="/cms/pair"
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
          Pair Screen
        </Link>
      </div>

      {/* Screens Grid */}
      {screens.length === 0 ? (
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
              d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
            />
          </svg>
          <p className="text-slate-900 font-medium">No screens connected</p>
          <p className="text-slate-500 text-sm mb-4">
            Open the player on a display and pair it
          </p>
          <Link
            to="/cms/pair"
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-medium transition-colors inline-block"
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
    <div className="bg-white rounded-xl p-5 border border-slate-200 hover:border-slate-300 hover:shadow-sm transition-all">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div
            className={`w-2.5 h-2.5 rounded-full ${isOnline ? "bg-emerald-500" : "bg-slate-300"}`}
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
              className="text-lg font-medium text-slate-900 bg-slate-100 border border-slate-300 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent"
              autoFocus
            />
          ) : (
            <h3 className="text-lg font-medium text-slate-900">
              {screen.name}
            </h3>
          )}
        </div>
        <span
          className={`text-xs px-2 py-1 rounded-full font-medium ${
            isOnline
              ? "bg-emerald-100 text-emerald-700"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          {isOnline ? "Online" : "Offline"}
        </span>
      </div>

      {/* Playlist Assignment */}
      <div className="mb-4">
        <label className="text-sm text-slate-500 block mb-1.5">
          Assigned Playlist
        </label>
        {isEditing ? (
          <select
            value={screen.assigned_playlist_id || ""}
            onChange={(e) => onAssignPlaylist(e.target.value || null)}
            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent"
          >
            <option value="">No playlist</option>
            {playlists.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        ) : (
          <p
            className={
              screen.playlist_name
                ? "text-slate-900 font-medium"
                : "text-slate-400"
            }
          >
            {screen.playlist_name || "No playlist assigned"}
          </p>
        )}
      </div>

      {/* Last seen */}
      {screen.last_ping && (
        <p className="text-sm text-slate-400 mb-4">
          Last seen: {new Date(screen.last_ping).toLocaleString()}
        </p>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        {isEditing ? (
          <button
            onClick={onCancelEdit}
            className="flex-1 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-medium transition-colors"
          >
            Done
          </button>
        ) : (
          <button
            onClick={onEdit}
            className="flex-1 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-medium transition-colors"
          >
            Edit
          </button>
        )}
        <button
          onClick={onDelete}
          className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-sm font-medium transition-colors"
        >
          Delete
        </button>
      </div>
    </div>
  );
}

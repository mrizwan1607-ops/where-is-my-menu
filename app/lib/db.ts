import type {
  Media,
  Playlist,
  PlaylistItem,
  Screen,
  PlaylistWithItems,
  PlaylistItemWithMedia,
} from "../types";

/**
 * Database utility functions for D1
 */

export async function getDb(env: Env): Promise<D1Database> {
  return env.DB;
}

// --- Media ---

export async function listMedia(db: D1Database): Promise<Media[]> {
  const result = await db
    .prepare("SELECT * FROM media ORDER BY created_at DESC")
    .all<Media>();
  return result.results;
}

export async function getMedia(
  db: D1Database,
  id: string
): Promise<Media | null> {
  return db.prepare("SELECT * FROM media WHERE id = ?").bind(id).first<Media>();
}

export async function createMedia(
  db: D1Database,
  media: Omit<Media, "created_at">
): Promise<Media> {
  await db
    .prepare(
      "INSERT INTO media (id, r2_object_key, filename, type, size_bytes) VALUES (?, ?, ?, ?, ?)"
    )
    .bind(
      media.id,
      media.r2_object_key,
      media.filename,
      media.type,
      media.size_bytes
    )
    .run();

  return getMedia(db, media.id) as Promise<Media>;
}

export async function deleteMedia(db: D1Database, id: string): Promise<void> {
  await db.prepare("DELETE FROM media WHERE id = ?").bind(id).run();
}

// --- Playlists ---

export async function listPlaylists(db: D1Database): Promise<Playlist[]> {
  const result = await db
    .prepare("SELECT * FROM playlists ORDER BY created_at DESC")
    .all<Playlist>();
  return result.results;
}

export async function getPlaylist(
  db: D1Database,
  id: string
): Promise<Playlist | null> {
  return db
    .prepare("SELECT * FROM playlists WHERE id = ?")
    .bind(id)
    .first<Playlist>();
}

export async function getPlaylistWithItems(
  db: D1Database,
  id: string
): Promise<PlaylistWithItems | null> {
  const playlist = await getPlaylist(db, id);
  if (!playlist) return null;

  const itemsResult = await db
    .prepare(
      `
    SELECT pi.*, m.id as media_id, m.r2_object_key, m.filename, m.type, m.size_bytes, m.created_at as media_created_at
    FROM playlist_items pi
    JOIN media m ON pi.media_id = m.id
    WHERE pi.playlist_id = ?
    ORDER BY pi.position
  `
    )
    .bind(id)
    .all();

  const items: PlaylistItemWithMedia[] = itemsResult.results.map(
    (row: Record<string, unknown>) => ({
      id: row.id as string,
      playlist_id: row.playlist_id as string,
      media_id: row.media_id as string,
      duration_seconds: row.duration_seconds as number,
      position: row.position as number,
      media: {
        id: row.media_id as string,
        r2_object_key: row.r2_object_key as string,
        filename: row.filename as string,
        type: row.type as "image" | "video",
        size_bytes: row.size_bytes as number,
        created_at: row.media_created_at as string,
      },
    })
  );

  return { ...playlist, items };
}

export async function createPlaylist(
  db: D1Database,
  playlist: Pick<Playlist, "id" | "name">
): Promise<Playlist> {
  await db
    .prepare("INSERT INTO playlists (id, name) VALUES (?, ?)")
    .bind(playlist.id, playlist.name)
    .run();
  return getPlaylist(db, playlist.id) as Promise<Playlist>;
}

export async function updatePlaylist(
  db: D1Database,
  id: string,
  name: string
): Promise<Playlist | null> {
  await db
    .prepare(
      "UPDATE playlists SET name = ?, updated_at = datetime('now') WHERE id = ?"
    )
    .bind(name, id)
    .run();
  return getPlaylist(db, id);
}

export async function deletePlaylist(
  db: D1Database,
  id: string
): Promise<void> {
  await db.prepare("DELETE FROM playlists WHERE id = ?").bind(id).run();
}

// --- Playlist Items ---

export async function updatePlaylistItems(
  db: D1Database,
  playlistId: string,
  items: Array<{ media_id: string; duration_seconds: number; position: number }>
): Promise<void> {
  // Delete existing items
  await db
    .prepare("DELETE FROM playlist_items WHERE playlist_id = ?")
    .bind(playlistId)
    .run();

  // Insert new items
  for (const item of items) {
    await db
      .prepare(
        "INSERT INTO playlist_items (id, playlist_id, media_id, duration_seconds, position) VALUES (?, ?, ?, ?, ?)"
      )
      .bind(
        crypto.randomUUID(),
        playlistId,
        item.media_id,
        item.duration_seconds,
        item.position
      )
      .run();
  }

  // Update playlist timestamp
  await db
    .prepare("UPDATE playlists SET updated_at = datetime('now') WHERE id = ?")
    .bind(playlistId)
    .run();
}

// --- Screens ---

export async function listScreens(db: D1Database): Promise<Screen[]> {
  const result = await db
    .prepare("SELECT * FROM screens ORDER BY created_at DESC")
    .all<Screen>();
  return result.results;
}

export async function getScreen(
  db: D1Database,
  id: string
): Promise<Screen | null> {
  return db
    .prepare("SELECT * FROM screens WHERE id = ?")
    .bind(id)
    .first<Screen>();
}

export async function createScreen(
  db: D1Database,
  screen: Pick<Screen, "id" | "name">
): Promise<Screen> {
  await db
    .prepare("INSERT INTO screens (id, name) VALUES (?, ?)")
    .bind(screen.id, screen.name)
    .run();
  return getScreen(db, screen.id) as Promise<Screen>;
}

export async function updateScreen(
  db: D1Database,
  id: string,
  updates: Partial<
    Pick<Screen, "name" | "assigned_playlist_id" | "status" | "last_ping">
  >
): Promise<Screen | null> {
  const fields: string[] = [];
  const values: unknown[] = [];

  if (updates.name !== undefined) {
    fields.push("name = ?");
    values.push(updates.name);
  }
  if (updates.assigned_playlist_id !== undefined) {
    fields.push("assigned_playlist_id = ?");
    values.push(updates.assigned_playlist_id);
  }
  if (updates.status !== undefined) {
    fields.push("status = ?");
    values.push(updates.status);
  }
  if (updates.last_ping !== undefined) {
    fields.push("last_ping = ?");
    values.push(updates.last_ping);
  }

  if (fields.length === 0) return getScreen(db, id);

  values.push(id);
  await db
    .prepare(`UPDATE screens SET ${fields.join(", ")} WHERE id = ?`)
    .bind(...values)
    .run();
  return getScreen(db, id);
}

export async function deleteScreen(db: D1Database, id: string): Promise<void> {
  await db.prepare("DELETE FROM screens WHERE id = ?").bind(id).run();
}

export async function updateScreenHeartbeat(
  db: D1Database,
  id: string
): Promise<void> {
  await db
    .prepare(
      "UPDATE screens SET status = 'online', last_ping = datetime('now') WHERE id = ?"
    )
    .bind(id)
    .run();
}

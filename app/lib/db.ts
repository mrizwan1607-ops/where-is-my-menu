import type {
  Media,
  Playlist,
  PlaylistItem,
  Screen,
  PlaylistWithItems,
  PlaylistItemWithMedia,
  User,
  Tenant,
} from "../types";

/**
 * Database utility functions for D1 with tenant scoping
 */

// --- Tenants ---

export async function getTenant(
  db: D1Database,
  id: string
): Promise<Tenant | null> {
  return db
    .prepare("SELECT * FROM tenants WHERE id = ?")
    .bind(id)
    .first<Tenant>();
}

// --- Users ---

export async function getUserByEmail(
  db: D1Database,
  email: string
): Promise<User | null> {
  return db
    .prepare("SELECT * FROM users WHERE email = ?")
    .bind(email.toLowerCase())
    .first<User>();
}

export async function getUserById(
  db: D1Database,
  id: string
): Promise<User | null> {
  return db.prepare("SELECT * FROM users WHERE id = ?").bind(id).first<User>();
}

// --- Tenant Storage ---

export async function getTenantStorageUsage(
  db: D1Database,
  tenantId: string
): Promise<{ storage_used_bytes: number; storage_limit_bytes: number }> {
  const result = await db
    .prepare(
      "SELECT storage_used_bytes, storage_limit_bytes FROM tenants WHERE id = ?"
    )
    .bind(tenantId)
    .first<{ storage_used_bytes: number; storage_limit_bytes: number }>();
  return result ?? { storage_used_bytes: 0, storage_limit_bytes: 1073741824 };
}

export async function incrementTenantStorage(
  db: D1Database,
  tenantId: string,
  bytes: number
): Promise<void> {
  await db
    .prepare(
      "UPDATE tenants SET storage_used_bytes = storage_used_bytes + ? WHERE id = ?"
    )
    .bind(bytes, tenantId)
    .run();
}

export async function decrementTenantStorage(
  db: D1Database,
  tenantId: string,
  bytes: number
): Promise<void> {
  await db
    .prepare(
      "UPDATE tenants SET storage_used_bytes = MAX(0, storage_used_bytes - ?) WHERE id = ?"
    )
    .bind(bytes, tenantId)
    .run();
}

// --- Pagination Helper ---

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function parsePagination(url: URL): { page: number; limit: number; offset: number } {
  const rawPage = parseInt(url.searchParams.get("page") || "1", 10);
  const rawLimit = parseInt(url.searchParams.get("limit") || "20", 10);
  const page = Math.max(1, isNaN(rawPage) ? 1 : rawPage);
  const limit = Math.min(100, Math.max(1, isNaN(rawLimit) ? 20 : rawLimit));
  return { page, limit, offset: (page - 1) * limit };
}

// --- Media (Tenant-Scoped) ---

export async function listMedia(
  db: D1Database,
  tenantId: string,
): Promise<Media[]>;
export async function listMedia(
  db: D1Database,
  tenantId: string,
  pagination: { limit: number; offset: number; page: number },
): Promise<PaginatedResult<Media>>;
export async function listMedia(
  db: D1Database,
  tenantId: string,
  pagination?: { limit: number; offset: number; page: number },
): Promise<Media[] | PaginatedResult<Media>> {
  if (!pagination) {
    const result = await db
      .prepare("SELECT * FROM media WHERE tenant_id = ? ORDER BY created_at DESC")
      .bind(tenantId)
      .all<Media>();
    return result.results;
  }

  const [countResult, result] = await Promise.all([
    db.prepare("SELECT COUNT(*) as count FROM media WHERE tenant_id = ?")
      .bind(tenantId)
      .first<{ count: number }>(),
    db.prepare("SELECT * FROM media WHERE tenant_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?")
      .bind(tenantId, pagination.limit, pagination.offset)
      .all<Media>(),
  ]);

  const total = countResult?.count ?? 0;
  return {
    data: result.results,
    total,
    page: pagination.page,
    limit: pagination.limit,
    totalPages: Math.ceil(total / pagination.limit),
  };
}

export async function getMedia(
  db: D1Database,
  id: string,
  tenantId: string
): Promise<Media | null> {
  return db
    .prepare("SELECT * FROM media WHERE id = ? AND tenant_id = ?")
    .bind(id, tenantId)
    .first<Media>();
}

export async function createMedia(
  db: D1Database,
  media: Omit<Media, "created_at">
): Promise<Media> {
  await db
    .prepare(
      "INSERT INTO media (id, tenant_id, r2_object_key, filename, type, size_bytes) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .bind(
      media.id,
      media.tenant_id,
      media.r2_object_key,
      media.filename,
      media.type,
      media.size_bytes
    )
    .run();

  return db
    .prepare("SELECT * FROM media WHERE id = ?")
    .bind(media.id)
    .first<Media>() as Promise<Media>;
}

export async function deleteMedia(
  db: D1Database,
  id: string,
  tenantId: string
): Promise<boolean> {
  const result = await db
    .prepare("DELETE FROM media WHERE id = ? AND tenant_id = ?")
    .bind(id, tenantId)
    .run();
  return result.meta.changes > 0;
}

// --- Playlists (Tenant-Scoped) ---

export async function listPlaylists(
  db: D1Database,
  tenantId: string,
): Promise<Playlist[]>;
export async function listPlaylists(
  db: D1Database,
  tenantId: string,
  pagination: { limit: number; offset: number; page: number },
): Promise<PaginatedResult<Playlist>>;
export async function listPlaylists(
  db: D1Database,
  tenantId: string,
  pagination?: { limit: number; offset: number; page: number },
): Promise<Playlist[] | PaginatedResult<Playlist>> {
  if (!pagination) {
    const result = await db
      .prepare("SELECT * FROM playlists WHERE tenant_id = ? ORDER BY created_at DESC")
      .bind(tenantId)
      .all<Playlist>();
    return result.results;
  }

  const [countResult, result] = await Promise.all([
    db.prepare("SELECT COUNT(*) as count FROM playlists WHERE tenant_id = ?")
      .bind(tenantId)
      .first<{ count: number }>(),
    db.prepare("SELECT * FROM playlists WHERE tenant_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?")
      .bind(tenantId, pagination.limit, pagination.offset)
      .all<Playlist>(),
  ]);

  const total = countResult?.count ?? 0;
  return {
    data: result.results,
    total,
    page: pagination.page,
    limit: pagination.limit,
    totalPages: Math.ceil(total / pagination.limit),
  };
}

export async function getPlaylist(
  db: D1Database,
  id: string,
  tenantId: string
): Promise<Playlist | null> {
  return db
    .prepare("SELECT * FROM playlists WHERE id = ? AND tenant_id = ?")
    .bind(id, tenantId)
    .first<Playlist>();
}

export async function getPlaylistWithItems(
  db: D1Database,
  id: string,
  tenantId?: string
): Promise<PlaylistWithItems | null> {
  const playlist = tenantId
    ? await getPlaylist(db, id, tenantId)
    : await db
        .prepare("SELECT * FROM playlists WHERE id = ?")
        .bind(id)
        .first<Playlist>();

  if (!playlist) return null;

  const itemsResult = await db
    .prepare(
      `
    SELECT pi.*, m.id as media_id, m.r2_object_key, m.filename, m.type, m.size_bytes, m.created_at as media_created_at, m.tenant_id as media_tenant_id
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
        tenant_id: row.media_tenant_id as string,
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
  playlist: Pick<Playlist, "id" | "name" | "tenant_id">
): Promise<Playlist> {
  await db
    .prepare("INSERT INTO playlists (id, tenant_id, name) VALUES (?, ?, ?)")
    .bind(playlist.id, playlist.tenant_id, playlist.name)
    .run();
  return db
    .prepare("SELECT * FROM playlists WHERE id = ?")
    .bind(playlist.id)
    .first<Playlist>() as Promise<Playlist>;
}

export async function updatePlaylist(
  db: D1Database,
  id: string,
  tenantId: string,
  name: string
): Promise<Playlist | null> {
  await db
    .prepare(
      "UPDATE playlists SET name = ?, updated_at = datetime('now') WHERE id = ? AND tenant_id = ?"
    )
    .bind(name, id, tenantId)
    .run();
  return getPlaylist(db, id, tenantId);
}

export async function deletePlaylist(
  db: D1Database,
  id: string,
  tenantId: string
): Promise<boolean> {
  const result = await db
    .prepare("DELETE FROM playlists WHERE id = ? AND tenant_id = ?")
    .bind(id, tenantId)
    .run();
  return result.meta.changes > 0;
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

// --- Screens (Tenant-Scoped) ---

export async function listScreens(
  db: D1Database,
  tenantId: string,
): Promise<Screen[]>;
export async function listScreens(
  db: D1Database,
  tenantId: string,
  pagination: { limit: number; offset: number; page: number },
): Promise<PaginatedResult<Screen>>;
export async function listScreens(
  db: D1Database,
  tenantId: string,
  pagination?: { limit: number; offset: number; page: number },
): Promise<Screen[] | PaginatedResult<Screen>> {
  if (!pagination) {
    const result = await db
      .prepare("SELECT * FROM screens WHERE tenant_id = ? ORDER BY created_at DESC")
      .bind(tenantId)
      .all<Screen>();
    return result.results;
  }

  const [countResult, result] = await Promise.all([
    db.prepare("SELECT COUNT(*) as count FROM screens WHERE tenant_id = ?")
      .bind(tenantId)
      .first<{ count: number }>(),
    db.prepare("SELECT * FROM screens WHERE tenant_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?")
      .bind(tenantId, pagination.limit, pagination.offset)
      .all<Screen>(),
  ]);

  const total = countResult?.count ?? 0;
  return {
    data: result.results,
    total,
    page: pagination.page,
    limit: pagination.limit,
    totalPages: Math.ceil(total / pagination.limit),
  };
}

export async function getScreen(
  db: D1Database,
  id: string,
  tenantId?: string
): Promise<Screen | null> {
  if (tenantId) {
    return db
      .prepare("SELECT * FROM screens WHERE id = ? AND tenant_id = ?")
      .bind(id, tenantId)
      .first<Screen>();
  }
  return db
    .prepare("SELECT * FROM screens WHERE id = ?")
    .bind(id)
    .first<Screen>();
}

export async function createScreen(
  db: D1Database,
  screen: Pick<Screen, "id" | "name" | "tenant_id">
): Promise<Screen> {
  await db
    .prepare("INSERT INTO screens (id, tenant_id, name) VALUES (?, ?, ?)")
    .bind(screen.id, screen.tenant_id, screen.name)
    .run();
  return db
    .prepare("SELECT * FROM screens WHERE id = ?")
    .bind(screen.id)
    .first<Screen>() as Promise<Screen>;
}

export async function updateScreen(
  db: D1Database,
  id: string,
  tenantId: string,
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

  if (fields.length === 0) return getScreen(db, id, tenantId);

  values.push(id, tenantId);
  await db
    .prepare(
      `UPDATE screens SET ${fields.join(", ")} WHERE id = ? AND tenant_id = ?`
    )
    .bind(...values)
    .run();
  return getScreen(db, id, tenantId);
}

export async function deleteScreen(
  db: D1Database,
  id: string,
  tenantId: string
): Promise<boolean> {
  const result = await db
    .prepare("DELETE FROM screens WHERE id = ? AND tenant_id = ?")
    .bind(id, tenantId)
    .run();
  return result.meta.changes > 0;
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

export async function markStaleScreensOffline(
  db: D1Database,
  staleThresholdMinutes: number = 5
): Promise<number> {
  const result = await db
    .prepare(
      `UPDATE screens 
       SET status = 'offline' 
       WHERE status = 'online' 
       AND last_ping IS NOT NULL 
       AND last_ping < datetime('now', '-' || ? || ' minutes')`
    )
    .bind(staleThresholdMinutes)
    .run();
  return result.meta.changes;
}

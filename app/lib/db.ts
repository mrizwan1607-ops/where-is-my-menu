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

// ============================
// Super Admin Query Functions
// ============================

// --- Admin Tenant Queries ---

export interface AdminTenantRow {
  id: string;
  name: string;
  plan_id: string | null;
  plan_name: string | null;
  status: string;
  storage_used_bytes: number;
  storage_limit_bytes: number;
  screen_limit_override: number | null;
  media_limit_override: number | null;
  created_at: string;
  user_count: number;
  screen_count: number;
  screen_online_count: number;
}

export async function listTenantsAdmin(
  db: D1Database,
  opts: {
    page: number;
    limit: number;
    search?: string;
    status?: string;
    plan?: string;
  }
): Promise<PaginatedResult<AdminTenantRow>> {
  const { page, limit, search, status, plan } = opts;
  const offset = (page - 1) * limit;

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (search) {
    conditions.push(`(t.name LIKE ? OR t.id IN (SELECT tenant_id FROM users WHERE email LIKE ?))`);
    params.push(`%${search}%`, `%${search}%`);
  }
  if (status) {
    conditions.push(`t.status = ?`);
    params.push(status);
  }
  if (plan) {
    conditions.push(`t.plan_id = ?`);
    params.push(plan);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const countQuery = `SELECT COUNT(*) as count FROM tenants t ${whereClause}`;
  const countResult = await db
    .prepare(countQuery)
    .bind(...params)
    .first<{ count: number }>();
  const total = countResult?.count ?? 0;

  const dataQuery = `
    SELECT
      t.id,
      t.name,
      t.plan_id,
      p.name as plan_name,
      COALESCE(t.status, 'active') as status,
      t.storage_used_bytes,
      t.storage_limit_bytes,
      t.screen_limit_override,
      t.media_limit_override,
      t.created_at,
      (SELECT COUNT(*) FROM users u WHERE u.tenant_id = t.id) as user_count,
      (SELECT COUNT(*) FROM screens s WHERE s.tenant_id = t.id) as screen_count,
      (SELECT COUNT(*) FROM screens s WHERE s.tenant_id = t.id AND s.status = 'online') as screen_online_count
    FROM tenants t
    LEFT JOIN plans p ON t.plan_id = p.id
    ${whereClause}
    ORDER BY t.created_at DESC
    LIMIT ? OFFSET ?
  `;

  const dataResult = await db
    .prepare(dataQuery)
    .bind(...params, limit, offset)
    .all<AdminTenantRow>();

  return {
    data: dataResult.results,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export interface AdminTenantDetail {
  id: string;
  name: string;
  plan_id: string | null;
  plan_name: string | null;
  status: string;
  storage_used_bytes: number;
  storage_limit_bytes: number;
  screen_limit_override: number | null;
  media_limit_override: number | null;
  created_at: string;
  users: Array<{
    id: string;
    email: string;
    name: string;
    role: string;
    email_verified: number;
    is_super_admin: number;
    created_at: string;
  }>;
  screen_count: number;
  screen_online_count: number;
  media_count: number;
  playlist_count: number;
}

export async function getTenantDetailAdmin(
  db: D1Database,
  tenantId: string
): Promise<AdminTenantDetail | null> {
  const tenant = await db
    .prepare(
      `SELECT t.*, p.name as plan_name
       FROM tenants t
       LEFT JOIN plans p ON t.plan_id = p.id
       WHERE t.id = ?`
    )
    .bind(tenantId)
    .first<{
      id: string;
      name: string;
      plan_id: string | null;
      plan_name: string | null;
      status: string;
      storage_used_bytes: number;
      storage_limit_bytes: number;
      screen_limit_override: number | null;
      media_limit_override: number | null;
      created_at: string;
    }>();

  if (!tenant) return null;

  const [usersResult, screenStats, mediaCount, playlistCount] = await Promise.all([
    db
      .prepare(
        `SELECT id, email, name, role, email_verified, is_super_admin, created_at
         FROM users WHERE tenant_id = ? ORDER BY created_at ASC`
      )
      .bind(tenantId)
      .all<{
        id: string;
        email: string;
        name: string;
        role: string;
        email_verified: number;
        is_super_admin: number;
        created_at: string;
      }>(),
    db
      .prepare(
        `SELECT
           COUNT(*) as total,
           SUM(CASE WHEN status = 'online' THEN 1 ELSE 0 END) as online
         FROM screens WHERE tenant_id = ?`
      )
      .bind(tenantId)
      .first<{ total: number; online: number }>(),
    db
      .prepare(`SELECT COUNT(*) as count FROM media WHERE tenant_id = ?`)
      .bind(tenantId)
      .first<{ count: number }>(),
    db
      .prepare(`SELECT COUNT(*) as count FROM playlists WHERE tenant_id = ?`)
      .bind(tenantId)
      .first<{ count: number }>(),
  ]);

  return {
    ...tenant,
    status: tenant.status ?? "active",
    users: usersResult.results,
    screen_count: screenStats?.total ?? 0,
    screen_online_count: screenStats?.online ?? 0,
    media_count: mediaCount?.count ?? 0,
    playlist_count: playlistCount?.count ?? 0,
  };
}

export async function updateTenantAdmin(
  db: D1Database,
  tenantId: string,
  updates: {
    status?: string;
    planId?: string;
    storageLimitOverride?: number;
    screenLimitOverride?: number | null;
    mediaLimitOverride?: number | null;
    name?: string;
  }
): Promise<boolean> {
  const fields: string[] = [];
  const values: unknown[] = [];

  if (updates.status !== undefined) {
    fields.push("status = ?");
    values.push(updates.status);
  }
  if (updates.planId !== undefined) {
    fields.push("plan_id = ?");
    values.push(updates.planId);
  }
  if (updates.storageLimitOverride !== undefined) {
    fields.push("storage_limit_bytes = ?");
    values.push(updates.storageLimitOverride);
  }
  if (updates.screenLimitOverride !== undefined) {
    fields.push("screen_limit_override = ?");
    values.push(updates.screenLimitOverride);
  }
  if (updates.mediaLimitOverride !== undefined) {
    fields.push("media_limit_override = ?");
    values.push(updates.mediaLimitOverride);
  }
  if (updates.name !== undefined) {
    fields.push("name = ?");
    values.push(updates.name);
  }

  if (fields.length === 0) return false;

  // First check if the tenant exists
  const tenant = await db
    .prepare("SELECT id FROM tenants WHERE id = ?")
    .bind(tenantId)
    .first();
  if (!tenant) return false;

  values.push(tenantId);
  await db
    .prepare(`UPDATE tenants SET ${fields.join(", ")} WHERE id = ?`)
    .bind(...values)
    .run();
  return true;
}

export async function deleteTenantAdmin(
  db: D1Database,
  tenantId: string
): Promise<{ mediaR2Keys: string[] }> {
  // Get all R2 keys for media belonging to this tenant (for R2 cleanup)
  const mediaResult = await db
    .prepare(`SELECT r2_object_key FROM media WHERE tenant_id = ?`)
    .bind(tenantId)
    .all<{ r2_object_key: string }>();
  const mediaR2Keys = mediaResult.results.map((m) => m.r2_object_key);

  // Delete in order respecting foreign keys
  await db
    .prepare(
      `DELETE FROM playlist_items WHERE playlist_id IN (SELECT id FROM playlists WHERE tenant_id = ?)`
    )
    .bind(tenantId)
    .run();
  await db
    .prepare(`DELETE FROM playlists WHERE tenant_id = ?`)
    .bind(tenantId)
    .run();
  await db
    .prepare(`DELETE FROM media WHERE tenant_id = ?`)
    .bind(tenantId)
    .run();
  await db
    .prepare(`DELETE FROM screens WHERE tenant_id = ?`)
    .bind(tenantId)
    .run();
  await db
    .prepare(`DELETE FROM users WHERE tenant_id = ?`)
    .bind(tenantId)
    .run();
  await db
    .prepare(`DELETE FROM tenants WHERE id = ?`)
    .bind(tenantId)
    .run();

  return { mediaR2Keys };
}

export async function createTenantAdmin(
  db: D1Database,
  data: {
    tenantId: string;
    name: string;
    planId: string;
    adminUserId: string;
    adminEmail: string;
    adminPasswordHash: string;
    adminName: string;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO tenants (id, name, plan_id, status) VALUES (?, ?, ?, 'active')`
    )
    .bind(data.tenantId, data.name, data.planId)
    .run();

  await db
    .prepare(
      `INSERT INTO users (id, tenant_id, email, password_hash, name, role, email_verified, is_super_admin)
       VALUES (?, ?, ?, ?, ?, 'owner', 1, 0)`
    )
    .bind(
      data.adminUserId,
      data.tenantId,
      data.adminEmail.toLowerCase(),
      data.adminPasswordHash,
      data.adminName
    )
    .run();
}

export async function resetUserPasswordAdmin(
  db: D1Database,
  userId: string,
  tempPasswordHash: string
): Promise<boolean> {
  const result = await db
    .prepare(
      `UPDATE users SET password_hash = ?, force_password_change = 1 WHERE id = ?`
    )
    .bind(tempPasswordHash, userId)
    .run();
  return result.meta.changes > 0;
}

export async function forceLogoutUserAdmin(
  db: D1Database,
  userId: string
): Promise<boolean> {
  const result = await db
    .prepare(
      `UPDATE users SET jwt_invalidated_before = datetime('now') WHERE id = ?`
    )
    .bind(userId)
    .run();
  return result.meta.changes > 0;
}

// --- Admin Screen Queries ---

export interface AdminScreenRow {
  id: string;
  name: string;
  tenant_id: string;
  tenant_name: string;
  status: string;
  last_ping: string | null;
  assigned_playlist_id: string | null;
  playlist_name: string | null;
  created_at: string;
}

export async function listAllScreensAdmin(
  db: D1Database,
  opts: {
    page: number;
    limit: number;
    search?: string;
    status?: string;
    tenantId?: string;
  }
): Promise<PaginatedResult<AdminScreenRow>> {
  const { page, limit, search, status, tenantId } = opts;
  const offset = (page - 1) * limit;

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (search) {
    conditions.push(`(s.name LIKE ? OR t.name LIKE ?)`);
    params.push(`%${search}%`, `%${search}%`);
  }
  if (status) {
    conditions.push(`s.status = ?`);
    params.push(status);
  }
  if (tenantId) {
    conditions.push(`s.tenant_id = ?`);
    params.push(tenantId);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const countResult = await db
    .prepare(
      `SELECT COUNT(*) as count FROM screens s JOIN tenants t ON s.tenant_id = t.id ${whereClause}`
    )
    .bind(...params)
    .first<{ count: number }>();
  const total = countResult?.count ?? 0;

  const dataResult = await db
    .prepare(
      `SELECT s.*, t.name as tenant_name, p.name as playlist_name
       FROM screens s
       JOIN tenants t ON s.tenant_id = t.id
       LEFT JOIN playlists p ON s.assigned_playlist_id = p.id
       ${whereClause}
       ORDER BY s.last_ping DESC NULLS LAST, s.created_at DESC
       LIMIT ? OFFSET ?`
    )
    .bind(...params, limit, offset)
    .all<AdminScreenRow>();

  return {
    data: dataResult.results,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

// --- Platform Stats ---

export interface PlatformStats {
  totalTenants: number;
  totalUsers: number;
  totalScreens: number;
  screensOnline: number;
  totalMedia: number;
  totalStorageBytes: number;
  activeSessions: number;
  recentRegistrations: Array<{
    id: string;
    email: string;
    name: string;
    tenant_name: string;
    created_at: string;
  }>;
  screenActivity: Array<{
    id: string;
    name: string;
    tenant_name: string;
    status: string;
    last_ping: string | null;
  }>;
}

export async function getPlatformStats(
  db: D1Database
): Promise<PlatformStats> {
  const [tenants, users, screens, media, storage, activeSessions] =
    await Promise.all([
      db
        .prepare(`SELECT COUNT(*) as count FROM tenants`)
        .first<{ count: number }>(),
      db
        .prepare(`SELECT COUNT(*) as count FROM users`)
        .first<{ count: number }>(),
      db
        .prepare(
          `SELECT COUNT(*) as total, SUM(CASE WHEN status = 'online' THEN 1 ELSE 0 END) as online FROM screens`
        )
        .first<{ total: number; online: number }>(),
      db
        .prepare(`SELECT COUNT(*) as count FROM media`)
        .first<{ count: number }>(),
      db
        .prepare(
          `SELECT COALESCE(SUM(storage_used_bytes), 0) as total FROM tenants`
        )
        .first<{ total: number }>(),
      db
        .prepare(
          `SELECT COUNT(*) as count FROM users WHERE created_at > datetime('now', '-24 hours')`
        )
        .first<{ count: number }>(),
    ]);

  return {
    totalTenants: tenants?.count ?? 0,
    totalUsers: users?.count ?? 0,
    totalScreens: screens?.total ?? 0,
    screensOnline: screens?.online ?? 0,
    totalMedia: media?.count ?? 0,
    totalStorageBytes: storage?.total ?? 0,
    activeSessions: activeSessions?.count ?? 0,
    recentRegistrations: [],
    screenActivity: [],
  };
}

export async function getRecentRegistrations(
  db: D1Database,
  limit: number = 10
): Promise<
  Array<{
    id: string;
    email: string;
    name: string;
    tenant_name: string;
    created_at: string;
  }>
> {
  const result = await db
    .prepare(
      `SELECT u.id, u.email, u.name, t.name as tenant_name, u.created_at
       FROM users u
       JOIN tenants t ON u.tenant_id = t.id
       ORDER BY u.created_at DESC
       LIMIT ?`
    )
    .bind(limit)
    .all<{
      id: string;
      email: string;
      name: string;
      tenant_name: string;
      created_at: string;
    }>();
  return result.results;
}

export async function getScreenActivity(
  db: D1Database,
  limit: number = 10
): Promise<
  Array<{
    id: string;
    name: string;
    tenant_name: string;
    status: string;
    last_ping: string | null;
  }>
> {
  const result = await db
    .prepare(
      `SELECT s.id, s.name, t.name as tenant_name, s.status, s.last_ping
       FROM screens s
       JOIN tenants t ON s.tenant_id = t.id
       WHERE s.last_ping IS NOT NULL
       ORDER BY s.last_ping DESC
       LIMIT ?`
    )
    .bind(limit)
    .all<{
      id: string;
      name: string;
      tenant_name: string;
      status: string;
      last_ping: string | null;
    }>();
  return result.results;
}

// --- Plan Queries ---

export interface PlanRow {
  id: string;
  name: string;
  storage_limit_bytes: number;
  screen_limit: number;
  media_limit: number;
  user_limit: number;
  created_at: string;
  tenant_count: number;
}

export async function listPlansAdmin(
  db: D1Database
): Promise<PlanRow[]> {
  const result = await db
    .prepare(
      `SELECT p.*,
              (SELECT COUNT(*) FROM tenants t WHERE t.plan_id = p.id) as tenant_count
       FROM plans p
       ORDER BY p.storage_limit_bytes ASC`
    )
    .all<PlanRow>();
  return result.results;
}

export async function updatePlanAdmin(
  db: D1Database,
  planId: string,
  updates: {
    storageLimitBytes?: number;
    screenLimit?: number;
    mediaLimit?: number;
    userLimit?: number;
    name?: string;
  }
): Promise<boolean> {
  const fields: string[] = [];
  const values: unknown[] = [];

  if (updates.storageLimitBytes !== undefined) {
    fields.push("storage_limit_bytes = ?");
    values.push(updates.storageLimitBytes);
  }
  if (updates.screenLimit !== undefined) {
    fields.push("screen_limit = ?");
    values.push(updates.screenLimit);
  }
  if (updates.mediaLimit !== undefined) {
    fields.push("media_limit = ?");
    values.push(updates.mediaLimit);
  }
  if (updates.userLimit !== undefined) {
    fields.push("user_limit = ?");
    values.push(updates.userLimit);
  }
  if (updates.name !== undefined) {
    fields.push("name = ?");
    values.push(updates.name);
  }

  if (fields.length === 0) return false;

  values.push(planId);
  const result = await db
    .prepare(`UPDATE plans SET ${fields.join(", ")} WHERE id = ?`)
    .bind(...values)
    .run();
  return result.meta.changes > 0;
}

export async function createPlanAdmin(
  db: D1Database,
  plan: {
    id: string;
    name: string;
    storageLimitBytes: number;
    screenLimit: number;
    mediaLimit: number;
    userLimit: number;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO plans (id, name, storage_limit_bytes, screen_limit, media_limit, user_limit) VALUES (?, ?, ?, ?, ?, ?)`
    )
    .bind(
      plan.id,
      plan.name,
      plan.storageLimitBytes,
      plan.screenLimit,
      plan.mediaLimit,
      plan.userLimit
    )
    .run();
}

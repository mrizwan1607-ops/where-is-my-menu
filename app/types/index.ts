// Database types matching D1 schema

// === Auth & Multi-tenancy ===

export interface Tenant {
  id: string;
  name: string;
  storage_used_bytes: number;
  storage_limit_bytes: number;
  created_at: string;
}

export interface User {
  id: string;
  tenant_id: string;
  email: string;
  password_hash: string;
  name: string;
  role: "owner" | "admin" | "member";
  email_verified: number;
  verification_token_hash: string | null;
  verification_token_expires_at: string | null;
  reset_token_hash: string | null;
  reset_token_expires_at: string | null;
  is_super_admin: number;
  created_at: string;
}

export interface JWTPayload {
  sub: string; // User ID
  email: string; // User email
  name: string; // User display name
  tenantId: string; // Tenant ID for data scoping
  role: string; // User role (owner/admin/member)
  isSuperAdmin?: boolean; // Super admin flag (platform-level access)
  iat: number; // Issued at
  exp: number; // Expiration
}

export interface AuthContext {
  user: {
    id: string;
    email: string;
    name: string;
    tenantId: string;
    role: string;
    emailVerified?: boolean;
    isSuperAdmin?: boolean;
  };
}

// === Core entities ===

export interface Screen {
  id: string;
  tenant_id: string;
  name: string;
  assigned_playlist_id: string | null;
  last_ping: string | null;
  status: "online" | "offline";
  created_at: string;
}

export interface Playlist {
  id: string;
  tenant_id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface PlaylistItem {
  id: string;
  playlist_id: string;
  media_id: string;
  duration_seconds: number;
  position: number;
}

export interface Media {
  id: string;
  tenant_id: string;
  r2_object_key: string;
  filename: string;
  type: "image" | "video";
  size_bytes: number;
  created_at: string;
}

// Extended types for API responses

export interface PlaylistWithItems extends Playlist {
  items: PlaylistItemWithMedia[];
}

export interface PlaylistItemWithMedia extends PlaylistItem {
  media: Media;
}

export interface MediaWithUrl extends Media {
  url: string;
}

// Pairing types

export interface PairingCode {
  code: string;
  tenantId: string;
  createdAt: number;
  expiresAt: number;
}

export interface PairingResult {
  success: boolean;
  screenId?: string;
  error?: string;
}

// Player types

export interface PlayerPlaylist {
  playlistId: string;
  playlistName: string;
  items: PlayerPlaylistItem[];
  updatedAt: string;
}

export interface PlayerPlaylistItem {
  id: string;
  mediaId: string;
  type: "image" | "video";
  url: string;
  duration_seconds: number;
  position: number;
}

// WebSocket message types

export type WSMessageToPlayer =
  | { type: "playlist_updated"; playlist: PlayerPlaylist }
  | { type: "screen_unassigned" }
  | { type: "ping" };

export type WSMessageFromPlayer =
  | { type: "pong" }
  | { type: "heartbeat"; status: "online" };

// Database types matching D1 schema

export interface Screen {
  id: string;
  name: string;
  assigned_playlist_id: string | null;
  last_ping: string | null;
  status: "online" | "offline";
  created_at: string;
}

export interface Playlist {
  id: string;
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

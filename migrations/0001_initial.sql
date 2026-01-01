-- Playlists table (created first as it's referenced by screens)
CREATE TABLE playlists (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- Media table
CREATE TABLE media (
  id TEXT PRIMARY KEY,
  r2_object_key TEXT NOT NULL,
  filename TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('image', 'video')),
  size_bytes INTEGER NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

-- Screens table
CREATE TABLE screens (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  assigned_playlist_id TEXT REFERENCES playlists(id) ON DELETE SET NULL,
  last_ping TEXT,
  status TEXT DEFAULT 'offline',
  created_at TEXT DEFAULT (datetime('now'))
);

-- Playlist items (ordered media in a playlist)
CREATE TABLE playlist_items (
  id TEXT PRIMARY KEY,
  playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  media_id TEXT NOT NULL REFERENCES media(id) ON DELETE CASCADE,
  duration_seconds INTEGER NOT NULL DEFAULT 10,
  position INTEGER NOT NULL
);

-- Indexes
CREATE INDEX idx_screens_assigned_playlist ON screens(assigned_playlist_id);
CREATE INDEX idx_playlist_items_playlist_id ON playlist_items(playlist_id);
CREATE INDEX idx_playlist_items_media_id ON playlist_items(media_id);

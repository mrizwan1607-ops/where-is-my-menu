# Digital Signage Player - React Native Expo App Specification

Build a React Native Expo app for displaying digital signage content. The app is a "dumb" player that pairs with a backend CMS, downloads media for offline playback, and displays content in a full-screen immersive loop.

---

## Tech Stack

- **Framework**: React Native with Expo SDK
- **State**: AsyncStorage for persistent data
- **HTTP**: fetch or axios
- **Caching**: expo-file-system for media downloads
- **UI**: Full-screen, no navigation - just pairing screen and player screen

---

## App Flow

```
┌─────────────────┐
│   App Launch    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐     No      ┌─────────────────┐
│ Has screenId?   ├────────────►│  Pairing Screen │
└────────┬────────┘             └────────┬────────┘
         │ Yes                           │
         ▼                               ▼
┌─────────────────┐             ┌─────────────────┐
│ Validate Screen │             │ Show 6-digit    │
└────────┬────────┘             │ pairing code    │
         │                      └────────┬────────┘
         │ Valid                         │ Poll status
         ▼                               ▼
┌─────────────────┐             ┌─────────────────┐
│ Fetch Playlist  │◄────────────┤ Code claimed!   │
└────────┬────────┘             │ Store screenId  │
         │                      └─────────────────┘
         ▼
┌─────────────────┐
│ Download Media  │
│ (offline cache) │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Playback Loop   │◄──── Heartbeat every 30s
│ (full screen)   │◄──── Check for playlist updates
└─────────────────┘
```

---

## API Base URL

```
const API_BASE = "https://videowall.shabuilds.tech"; // Configure via env or settings
```

---

## API Endpoints

### 1. Generate Pairing Code

**Request:**

```http
POST /api/player/register
Content-Type: application/json
```

**Response:**

```json
{
  "code": "ABC123",
  "expiresAt": 1705840200000,
  "ttlSeconds": 900
}
```

**Usage:**

- Call on app launch if no stored `screenId`
- Display `code` prominently (large text, center screen)
- Show countdown timer using `expiresAt`
- If expired, call again for new code

---

### 2. Poll Pairing Status

**Request:**

```http
GET /api/player/status?code=ABC123
```

**Response (waiting):**

```json
{
  "found": true,
  "claimed": false,
  "expiresAt": 1705840200000
}
```

**Response (paired!):**

```json
{
  "found": true,
  "claimed": true,
  "screenId": "550e8400-e29b-41d4-a716-446655440000",
  "tenantId": "tenant-uuid"
}
```

**Response (expired):**

```json
{
  "found": false,
  "expired": true
}
```

**Usage:**

- Poll every 2-3 seconds while on pairing screen
- When `claimed: true`, save `screenId` to AsyncStorage
- Navigate to player screen

---

### 3. Get Playlist

**Request:**

```http
GET /api/player/playlist?screenId=<screenId>
```

**Response:**

```json
{
  "playlist": {
    "playlistId": "playlist-uuid",
    "playlistName": "Restaurant Menu",
    "updatedAt": "2026-01-21T10:00:00Z",
    "items": [
      {
        "id": "item-uuid-1",
        "mediaId": "media-uuid-1",
        "type": "image",
        "url": "/api/media/file/media/123-abc.jpg",
        "duration_seconds": 10,
        "position": 0
      },
      {
        "id": "item-uuid-2",
        "mediaId": "media-uuid-2",
        "type": "video",
        "url": "/api/media/file/media/456-def.mp4",
        "duration_seconds": 30,
        "position": 1
      }
    ]
  }
}
```

**Response (no playlist assigned):**

```json
{
  "playlist": null
}
```

**Usage:**

- Fetch after pairing completes
- Store `updatedAt` locally to detect changes
- URLs are relative - prepend `API_BASE`

---

### 4. Get Offline Manifest

**Request:**

```http
GET /api/player/manifest?screenId=<screenId>
```

**Response:**

```json
{
  "screenId": "screen-uuid",
  "playlistId": "playlist-uuid",
  "playlistUpdatedAt": "2026-01-21T10:00:00Z",
  "manifestVersion": "1705840200000",
  "files": [
    {
      "mediaId": "media-uuid-1",
      "url": "/api/media/file/media/123-abc.jpg",
      "type": "image",
      "filename": "menu-page1.jpg",
      "sizeBytes": 245000
    },
    {
      "mediaId": "media-uuid-2",
      "url": "/api/media/file/media/456-def.mp4",
      "type": "video",
      "filename": "promo-video.mp4",
      "sizeBytes": 15000000
    }
  ],
  "totalSizeBytes": 15245000
}
```

**Usage:**

- Fetch after getting playlist
- Compare `manifestVersion` with stored version
- Download files that don't exist locally
- Delete local files not in manifest
- Use `sizeBytes` for progress indicators

---

### 5. Send Heartbeat

**Request:**

```http
POST /api/player/heartbeat
Content-Type: application/json

{
  "screenId": "<screenId>",
  "orientation": "landscape",
  "lastPlaylistUpdatedAt": "2026-01-21T10:00:00Z"
}
```

**Response:**

```json
{
  "success": true,
  "playlistUpdated": false,
  "orientation": "landscape"
}
```

**Usage:**

- Send every 30 seconds during playback
- Include current orientation
- Include last known `playlistUpdatedAt`
- If `playlistUpdated: true`, fetch new playlist & manifest

---

## Screen Components

### 1. Pairing Screen

```
┌─────────────────────────────────────┐
│                                     │
│         Enter this code in          │
│          the CMS dashboard          │
│                                     │
│            ┌─────────┐              │
│            │ ABC123  │              │ ← Large, prominent
│            └─────────┘              │
│                                     │
│         Expires in 14:32            │ ← Countdown timer
│                                     │
│              ○ ○ ○                  │ ← Loading dots
│         Waiting for pairing...      │
│                                     │
└─────────────────────────────────────┘
```

### 2. Player Screen (Full Screen)

```
┌─────────────────────────────────────┐
│                                     │
│                                     │
│                                     │
│          [MEDIA CONTENT]            │ ← Image or Video
│          Full screen, no UI         │
│                                     │
│                                     │
│                                     │
└─────────────────────────────────────┘
```

### 3. Loading/Error States

- **Downloading**: Show progress bar with percentage
- **No Playlist**: "Waiting for content to be assigned..."
- **Network Error**: Show cached content if available, retry in background
- **Screen Deleted**: Clear AsyncStorage, return to pairing screen

---

## Local Storage Schema (AsyncStorage)

```typescript
interface LocalStorage {
  screenId: string | null;
  orientation: "landscape" | "portrait";
  lastPlaylistUpdatedAt: string | null;
  manifestVersion: string | null;
  cachedPlaylist: Playlist | null;
}
```

---

## Offline Media Caching

Use `expo-file-system` to download and cache media files:

```typescript
import * as FileSystem from "expo-file-system";

const CACHE_DIR = FileSystem.cacheDirectory + "media/";

async function downloadMedia(mediaId: string, url: string): Promise<string> {
  const localPath = CACHE_DIR + mediaId;
  const fullUrl = API_BASE + url;

  await FileSystem.downloadAsync(fullUrl, localPath);
  return localPath;
}

async function getLocalPath(mediaId: string): Promise<string | null> {
  const localPath = CACHE_DIR + mediaId;
  const info = await FileSystem.getInfoAsync(localPath);
  return info.exists ? localPath : null;
}
```

---

## Orientation Support

Allow user to toggle orientation locally (stored in AsyncStorage):

```typescript
import * as ScreenOrientation from "expo-screen-orientation";

// Lock to landscape
await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);

// Lock to portrait
await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT);
```

Add a hidden settings gesture (e.g., 5-tap in corner) to toggle orientation.

---

## Playback Logic

```typescript
function usePlaybackLoop(items: PlaylistItem[]) {
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (items.length === 0) return;

    const currentItem = items[currentIndex];
    const duration = currentItem.duration_seconds * 1000;

    const timer = setTimeout(() => {
      setCurrentIndex((prev) => (prev + 1) % items.length);
    }, duration);

    return () => clearTimeout(timer);
  }, [currentIndex, items]);

  return items[currentIndex];
}
```

---

## Key Implementation Notes

1. **No login required** - Pairing is the only auth mechanism
2. **screenId is the token** - Treat it like a bearer token
3. **Offline-first** - Always try to show cached content if network fails
4. **Full screen** - Hide status bar, no navigation chrome
5. **Auto-recovery** - If screen is deleted from CMS, detect 404 and re-pair
6. **Background sync** - Use heartbeat to detect playlist changes
7. **Smooth transitions** - Fade between media items for polish

---

## Error Handling

| Error                | Action                                               |
| -------------------- | ---------------------------------------------------- |
| Network timeout      | Use cached content, retry silently                   |
| 404 on playlist      | Screen may be deleted, clear screenId, go to pairing |
| 404 on media file    | Skip that item in playlist                           |
| Pairing code expired | Auto-generate new code                               |
| Empty playlist       | Show "Waiting for content..." message                |

import { useEffect, useState, useRef, useCallback } from "react";
import type { Route } from "./+types/index";
import type {
  PlayerPlaylist,
  PlayerPlaylistItem,
  WSMessageToPlayer,
} from "~/types";

const STORAGE_KEY = "signage_screen_id";
const HEARTBEAT_INTERVAL = 30000; // 30 seconds

export default function Player() {
  const [screenId, setScreenId] = useState<string | null>(null);
  const [playlist, setPlaylist] = useState<PlayerPlaylist | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const heartbeatRef = useRef<NodeJS.Timeout | null>(null);

  // Check for stored screen ID on mount
  useEffect(() => {
    const storedId = localStorage.getItem(STORAGE_KEY);
    if (storedId) {
      setScreenId(storedId);
    } else {
      // Redirect to pairing page
      window.location.href = "/player/pair";
    }
  }, []);

  // Fetch playlist when screen ID is available
  useEffect(() => {
    if (!screenId) return;

    const fetchPlaylist = async () => {
      try {
        const response = await fetch(
          `/api/player/playlist?screenId=${screenId}`
        );
        if (!response.ok) {
          if (response.status === 404) {
            // Screen was deleted, clear storage and redirect
            localStorage.removeItem(STORAGE_KEY);
            window.location.href = "/player/pair";
            return;
          }
          throw new Error("Failed to fetch playlist");
        }
        const data = (await response.json()) as {
          playlist: PlayerPlaylist | null;
        };
        setPlaylist(data.playlist);
        setCurrentIndex(0);
        setLoading(false);
      } catch (err) {
        setError("Failed to load playlist");
        setLoading(false);
      }
    };

    fetchPlaylist();
  }, [screenId]);

  // WebSocket connection for real-time updates
  useEffect(() => {
    if (!screenId) return;

    const connectWs = () => {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(
        `${protocol}//${window.location.host}/api/player/ws?screenId=${screenId}`
      );

      ws.onopen = () => {
        console.log("WebSocket connected");
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data) as WSMessageToPlayer;

          if (message.type === "playlist_updated") {
            setPlaylist(message.playlist);
            setCurrentIndex(0);
          } else if (message.type === "screen_unassigned") {
            setPlaylist(null);
          } else if (message.type === "ping") {
            ws.send(JSON.stringify({ type: "pong" }));
          }
        } catch (err) {
          console.error("Error parsing WebSocket message:", err);
        }
      };

      ws.onclose = () => {
        console.log("WebSocket disconnected, reconnecting...");
        setTimeout(connectWs, 3000);
      };

      ws.onerror = (err) => {
        console.error("WebSocket error:", err);
      };

      wsRef.current = ws;
    };

    connectWs();

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [screenId]);

  // Heartbeat
  useEffect(() => {
    if (!screenId) return;

    const sendHeartbeat = async () => {
      try {
        await fetch("/api/player/heartbeat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ screenId }),
        });
      } catch (err) {
        console.error("Heartbeat failed:", err);
      }
    };

    // Send immediately and then every interval
    sendHeartbeat();
    heartbeatRef.current = setInterval(sendHeartbeat, HEARTBEAT_INTERVAL);

    return () => {
      if (heartbeatRef.current) {
        clearInterval(heartbeatRef.current);
      }
    };
  }, [screenId]);

  // Advance to next item
  const advanceToNext = useCallback(() => {
    if (!playlist || playlist.items.length === 0) return;
    setCurrentIndex((prev) => (prev + 1) % playlist.items.length);
  }, [playlist]);

  // Loading state
  if (loading) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div className="text-center">
          <svg
            className="w-16 h-16 mx-auto mb-4 animate-spin text-blue-500"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
            />
          </svg>
          <p className="text-white text-xl">Loading...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div className="text-center">
          <svg
            className="w-16 h-16 mx-auto mb-4 text-red-500"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
          <p className="text-white text-xl">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-6 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-white"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // No playlist assigned
  if (!playlist || playlist.items.length === 0) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div className="text-center">
          <svg
            className="w-24 h-24 mx-auto mb-6 text-gray-600"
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
          <p className="text-gray-400 text-2xl mb-2">No Content</p>
          <p className="text-gray-500">Assign a playlist to this screen</p>
        </div>
      </div>
    );
  }

  const currentItem = playlist.items[currentIndex];

  return (
    <div className="w-full h-full">
      <MediaRenderer item={currentItem} onComplete={advanceToNext} />
    </div>
  );
}

function MediaRenderer({
  item,
  onComplete,
}: {
  item: PlayerPlaylistItem;
  onComplete: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Clear any existing timer
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    if (item.type === "image") {
      // For images, use the duration
      const duration = item.duration_seconds > 0 ? item.duration_seconds : 10;
      timerRef.current = setTimeout(onComplete, duration * 1000);
    } else if (item.type === "video") {
      // For videos, wait for video to load and play
      if (videoRef.current) {
        videoRef.current.currentTime = 0;
        videoRef.current.play().catch(console.error);
      }

      // If duration is set, use it; otherwise wait for video end
      if (item.duration_seconds > 0) {
        timerRef.current = setTimeout(onComplete, item.duration_seconds * 1000);
      }
    }

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [item.id, item.duration_seconds, onComplete]);

  if (item.type === "image") {
    return (
      <img
        src={item.url}
        alt=""
        className="w-full h-full object-contain"
        style={{ backgroundColor: "black" }}
      />
    );
  }

  return (
    <video
      ref={videoRef}
      src={item.url}
      className="w-full h-full object-contain"
      style={{ backgroundColor: "black" }}
      autoPlay
      muted
      playsInline
      onEnded={item.duration_seconds === 0 ? onComplete : undefined}
    />
  );
}

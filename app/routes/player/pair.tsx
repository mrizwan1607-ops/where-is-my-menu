import { useState, useEffect, useRef } from "react";

const STORAGE_KEY = "signage_screen_id";
const POLL_INTERVAL = 3000; // 3 seconds

interface RegisterResponse {
  code: string;
  expiresAt: number;
  ttlSeconds: number;
}

interface StatusResponse {
  found: boolean;
  expired?: boolean;
  claimed?: boolean;
  screenId?: string;
  screenName?: string;
  expiresAt?: number;
}

export default function PlayerPair() {
  const [code, setCode] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<NodeJS.Timeout | null>(null);

  // Generate pairing code on mount
  useEffect(() => {
    const generateCode = async () => {
      try {
        const response = await fetch("/api/player/register", {
          method: "POST",
        });

        if (!response.ok) {
          throw new Error("Failed to generate pairing code");
        }

        const data = (await response.json()) as RegisterResponse;
        setCode(data.code);
        setExpiresAt(data.expiresAt);
        setLoading(false);
      } catch (err) {
        setError("Failed to generate pairing code");
        setLoading(false);
      }
    };

    generateCode();
  }, []);

  // Poll for pairing status
  useEffect(() => {
    if (!code) return;

    const checkStatus = async () => {
      try {
        const response = await fetch(`/api/player/status?code=${code}`);
        const data = (await response.json()) as StatusResponse;

        if (data.claimed && data.screenId) {
          // Store screen ID and redirect to player
          localStorage.setItem(STORAGE_KEY, data.screenId);
          window.location.href = "/player";
          return;
        }

        if (data.expired || !data.found) {
          // Code expired, generate new one
          const newResponse = await fetch("/api/player/register", {
            method: "POST",
          });
          const newData = (await newResponse.json()) as RegisterResponse;
          setCode(newData.code);
          setExpiresAt(newData.expiresAt);
        }
      } catch (err) {
        console.error("Error checking pairing status:", err);
      }
    };

    pollRef.current = setInterval(checkStatus, POLL_INTERVAL);

    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
      }
    };
  }, [code]);

  // Loading state
  if (loading) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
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
          <p className="text-white text-xl">Generating pairing code...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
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
          <p className="text-white text-xl mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-white"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
      <div className="text-center">
        {/* Logo */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
            Digital Signage
          </h1>
          <p className="text-gray-400 mt-2">Screen Pairing</p>
        </div>

        {/* Pairing Code */}
        <div className="bg-gray-800/50 backdrop-blur-sm rounded-2xl p-12 border border-gray-700 shadow-2xl">
          <p className="text-gray-400 text-lg mb-4">
            Enter this code in the CMS
          </p>
          <div className="flex justify-center gap-3 mb-6">
            {code?.split("").map((char, i) => (
              <span
                key={i}
                className="w-16 h-20 bg-gradient-to-b from-gray-700 to-gray-800 rounded-xl flex items-center justify-center text-4xl font-mono font-bold text-white shadow-lg border border-gray-600"
              >
                {char}
              </span>
            ))}
          </div>

          {/* Timer */}
          <CountdownTimer expiresAt={expiresAt} />

          {/* Status indicator */}
          <div className="flex items-center justify-center gap-2 text-gray-500 mt-6">
            <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
            <span>Waiting for pairing...</span>
          </div>
        </div>

        {/* Instructions */}
        <div className="mt-8 text-gray-500 text-sm">
          <p>Go to the CMS dashboard and click "Pair Screen"</p>
        </div>
      </div>
    </div>
  );
}

function CountdownTimer({ expiresAt }: { expiresAt: number | null }) {
  const [timeLeft, setTimeLeft] = useState<number>(0);

  useEffect(() => {
    if (!expiresAt) return;

    const updateTimer = () => {
      const remaining = Math.max(
        0,
        Math.floor((expiresAt - Date.now()) / 1000)
      );
      setTimeLeft(remaining);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [expiresAt]);

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;

  return (
    <p className="text-gray-400 text-sm">
      Code expires in{" "}
      <span className="font-mono text-white">
        {minutes}:{seconds.toString().padStart(2, "0")}
      </span>
    </p>
  );
}

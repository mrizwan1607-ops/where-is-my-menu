import { useState } from "react";
import type { Route } from "./+types/pair";
import { Link, useNavigate } from "react-router";
import { apiFetch } from "~/lib/api-client";

export default function PairScreen() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [screenName, setScreenName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;

    setLoading(true);
    setError("");

    try {
      const response = await apiFetch("/api/screens/pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          screenName: screenName.trim() || undefined,
        }),
      });

      const result = await response.json();

      if (response.ok) {
        navigate("/cms/screens");
      } else {
        setError(result.error || "Failed to pair screen");
      }
    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Link
          to="/cms/screens"
          className="w-9 h-9 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg flex items-center justify-center transition-colors"
        >
          <svg
            className="w-4 h-4 text-slate-600"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </Link>
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Pair a Screen
          </h1>
          <p className="text-slate-500 mt-0.5">
            Enter the code displayed on your screen
          </p>
        </div>
      </div>

      {/* Pairing Form */}
      <div className="max-w-md mx-auto">
        <div className="bg-white rounded-xl p-6 border border-slate-200">
          {/* Instructions */}
          <div className="mb-6 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-sm font-medium">
                1
              </div>
              <p className="text-slate-700">
                Open{" "}
                <code className="bg-slate-100 px-1.5 py-0.5 rounded text-sm">
                  /player
                </code>{" "}
                on your TV
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-sm font-medium">
                2
              </div>
              <p className="text-slate-700">A 6-digit code will appear</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-sm font-medium">
                3
              </div>
              <p className="text-slate-700">Enter the code below</p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            {/* Code Input */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Pairing Code
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) =>
                  setCode(
                    e.target.value
                      .toUpperCase()
                      .replace(/[^A-Z0-9]/g, "")
                      .slice(0, 6),
                  )
                }
                placeholder="ABC123"
                className="w-full px-4 py-3 bg-white border border-slate-300 rounded-lg text-center text-2xl font-mono tracking-widest text-slate-900 placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                maxLength={6}
                autoFocus
              />
            </div>

            {/* Screen Name */}
            <div className="mb-5">
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Screen Name <span className="text-slate-400">(optional)</span>
              </label>
              <input
                type="text"
                value={screenName}
                onChange={(e) => setScreenName(e.target.value)}
                placeholder="e.g., Lobby TV"
                className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent"
              />
            </div>

            {/* Error */}
            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={code.length !== 6 || loading}
              className="w-full px-4 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <svg
                    className="w-4 h-4 animate-spin"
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
                  Pairing...
                </>
              ) : (
                "Pair Screen"
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

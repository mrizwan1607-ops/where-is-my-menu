import { useState } from "react";
import { useParams, Link, Navigate } from "react-router";
import { BILLBOARDS, MOCK_REQUESTS } from "~/lib/bidding-data";
import type { PlayRequest } from "~/lib/bidding-data";

export default function AdminPlayRequestDetail() {
  const { id } = useParams();
  const billboard = BILLBOARDS.find((b) => b.id === id);
  const [requests, setRequests] = useState<PlayRequest[]>(
    MOCK_REQUESTS.filter((r) => r.billboardId === id)
  );
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");

  if (!billboard) return <Navigate to="/admin/play-requests" replace />;

  const filtered = filter === "all" ? requests : requests.filter((r) => r.status === filter);

  const counts = {
    all: requests.length,
    pending: requests.filter((r) => r.status === "pending").length,
    approved: requests.filter((r) => r.status === "approved").length,
    rejected: requests.filter((r) => r.status === "rejected").length,
  };

  const handleStatusChange = (reqId: string, status: "approved" | "rejected") => {
    setRequests((prev) => prev.map((r) => (r.id === reqId ? { ...r, status } : r)));
    
    // Update the mock database array directly so it persists during the dev session
    const reqIndex = MOCK_REQUESTS.findIndex(r => r.id === reqId);
    if (reqIndex !== -1) {
      MOCK_REQUESTS[reqIndex].status = status;
    }
  };

  return (
    <div className="p-8">
      {/* Back */}
      <Link
        to="/admin/play-requests"
        className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900 mb-6 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
        </svg>
        Back to Billboards
      </Link>

      {/* ── Section 1: Billboard Details ── */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden mb-8">
        <div className="relative h-56 w-full bg-slate-900">
          {billboard.videoUrl ? (
            <video
              src={billboard.videoUrl}
              className="w-full h-full object-cover"
              autoPlay
              loop
              muted
              playsInline
            />
          ) : (
            <img
              src={billboard.photoUrl}
              alt={billboard.name}
              className="w-full h-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
          <div className="absolute bottom-0 left-0 p-6">
            <h1 className="text-3xl font-bold text-white">{billboard.name}</h1>
            <div className="flex items-center gap-1.5 mt-1 text-white/80 text-sm">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              {billboard.location}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100">
          <div className="p-5">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">Name</p>
            <p className="text-sm font-semibold text-slate-900">{billboard.name}</p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">Dimension</p>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 text-sm font-semibold">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
              </svg>
              {billboard.dimension}
            </span>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">Aspect Ratio</p>
            <p className="text-sm font-semibold text-slate-900">{billboard.aspectRatio}</p>
          </div>
        </div>
      </div>

      {/* ── Section 2: Play Requests ── */}
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-lg font-bold text-slate-900">Play Requests</h2>
        {/* Filter tabs */}
        <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
          {(["all", "pending", "approved", "rejected"] as const).map((key) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors ${
                filter === key
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {key} ({counts[key]})
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <svg className="mx-auto h-10 w-10 text-slate-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
          <p className="text-sm font-medium text-slate-700">No {filter === "all" ? "" : filter} requests</p>
          <p className="text-xs text-slate-400 mt-1">There are no play requests matching this filter.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((request) => (
            <div
              key={request.id}
              className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col sm:flex-row"
            >
              {/* Ad Preview */}
              <div className="w-full sm:w-44 h-44 bg-slate-900 relative flex-shrink-0">
                {request.adContentUrl.match(/\.(mp4|webm|ogg)$/i) ? (
                  <video src={request.adContentUrl} className="w-full h-full object-cover opacity-90" autoPlay loop muted playsInline />
                ) : (
                  <img src={request.adContentUrl} alt="Ad" className="w-full h-full object-cover opacity-90" />
                )}
                <div className="absolute top-2 left-2 px-2 py-0.5 bg-black/60 rounded text-xs text-white font-medium">
                  Ad Preview
                </div>
              </div>

              {/* Details */}
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">Contact</p>
                    <p className="text-sm font-semibold text-slate-900">{request.phoneNumber}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">Desired Timing</p>
                    <p className="text-sm font-semibold text-slate-900">{request.timing}</p>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${
                    request.status === "pending"
                      ? "bg-amber-100 text-amber-800"
                      : request.status === "approved"
                      ? "bg-green-100 text-green-800"
                      : "bg-red-100 text-red-800"
                  }`}>
                    {request.status}
                  </span>

                  {request.status === "pending" && (
                    <div className="flex gap-3">
                      <button
                        onClick={() => handleStatusChange(request.id, "rejected")}
                        className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                      >
                        Reject
                      </button>
                      <button
                        onClick={() => handleStatusChange(request.id, "approved")}
                        className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
                      >
                        Approve Bid
                      </button>
                    </div>
                  )}
                  {request.status === "approved" && (
                    <span className="flex items-center text-sm font-medium text-green-600">
                      <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      Scheduled for Play
                    </span>
                  )}
                  {request.status === "rejected" && (
                    <span className="flex items-center text-sm font-medium text-red-600">
                      <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      Bid Rejected
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

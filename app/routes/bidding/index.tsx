import { Link } from "react-router";
import { BILLBOARDS } from "~/lib/bidding-data";

export default function BiddingIndex() {
  return (
    <div className="min-h-screen bg-slate-50 py-8 px-3 sm:px-4 lg:px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            Available Billboards
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Browse and select a billboard for your ad
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {BILLBOARDS.map((billboard) => (
            <Link
              key={billboard.id}
              to={`/bidding/${billboard.id}`}
              className="group flex flex-col bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden hover:shadow-md transition-all"
            >
              <div className="bg-slate-200 relative overflow-hidden h-28">
                {billboard.videoUrl ? (
                  <video
                    src={billboard.videoUrl}
                    className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-300"
                    autoPlay
                    loop
                    muted
                    playsInline
                  />
                ) : (
                  <img
                    src={billboard.photoUrl}
                    alt={billboard.name}
                    className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-300"
                  />
                )}
              </div>
              <div className="p-3 flex-1 flex flex-col">
                <h3 className="text-sm font-semibold text-slate-900 line-clamp-2 mb-2">
                  {billboard.name}
                </h3>
                <div className="mt-auto space-y-1.5 text-xs text-slate-500">
                  <div className="flex items-center gap-1.5">
                    <svg className="w-3 h-3 text-indigo-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                    </svg>
                    <span className="font-medium text-slate-700">{billboard.dimension}</span>
                    <span className="text-slate-400">• {billboard.aspectRatio}</span>
                  </div>
                  <div className="flex items-center gap-1.5 min-h-5">
                    <svg className="w-3 h-3 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <span className="line-clamp-1">{billboard.location}</span>
                  </div>
                </div>
                <div className="mt-3">
                  <span className="inline-flex justify-center items-center px-2.5 py-1.5 border border-transparent text-xs font-medium rounded-full text-indigo-700 bg-indigo-50 group-hover:bg-indigo-100 transition-colors whitespace-nowrap">
                    View Details
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

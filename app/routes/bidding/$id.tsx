import { useParams, Link, Navigate } from "react-router";
import { BILLBOARDS } from "~/lib/bidding-data";

export default function BillboardDetails() {
  const { id } = useParams();
  const billboard = BILLBOARDS.find((b) => b.id === id);

  if (!billboard) {
    return <Navigate to="/bidding" replace />;
  }

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <Link
          to="/bidding"
          className="inline-flex items-center text-sm font-medium text-slate-500 hover:text-slate-900 mb-8 transition-colors"
        >
          <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Billboards
        </Link>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="h-96 w-full relative">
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
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
            <div className="absolute bottom-0 left-0 p-8">
              <h1 className="text-4xl font-bold text-white mb-2">{billboard.name}</h1>
              <div className="flex items-center text-white/90">
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {billboard.location}
              </div>
            </div>
          </div>

          <div className="p-8">
            <h2 className="text-xl font-semibold text-slate-900 mb-4">Billboard Specifications</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 p-6 rounded-xl border border-slate-100">
              <div>
                <dt className="text-sm font-medium text-slate-500">Dimensions</dt>
                <dd className="mt-1 text-2xl font-semibold text-indigo-600">{billboard.dimension}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-slate-500">Aspect Ratio</dt>
                <dd className="mt-1 text-2xl font-semibold text-slate-900">{billboard.aspectRatio}</dd>
              </div>
            </div>

            <div className="mt-10 flex justify-end">
              <Link
                to={`/bidding/${billboard.id}/preview`}
                className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-lg shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
              >
                Proceed to Ad Preview
                <svg className="ml-2 w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { BILLBOARDS, type Billboard } from "~/lib/bidding-data";
import { loadUserBillboards } from "~/lib/billboards-store";

export default function CMSBillboards() {
  const [query, setQuery] = useState("");
  const [userBillboards, setUserBillboards] = useState<Billboard[]>([]);

  useEffect(() => {
    setUserBillboards(loadUserBillboards());
  }, []);

  const allBillboards = useMemo(
    () => [...BILLBOARDS, ...userBillboards],
    [userBillboards],
  );

  const filteredBillboards = useMemo(
    () =>
      allBillboards.filter((billboard) =>
        [billboard.name, billboard.location, billboard.dimension, billboard.aspectRatio]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [query, allBillboards],
  );

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Billboards</h1>
          <p className="text-slate-500 mt-1">Manage your billboard inventory</p>
        </div>
        <Link
          to="/cms/billboards/create"
          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          Add Billboard
        </Link>
      </div>

      {/* Search */}
      <div className="relative mb-6 max-w-md">
        <input
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name, location, or spec"
          className="w-full px-4 py-2.5 pl-10 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent"
        />
        <svg className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M16.65 16.65A7.5 7.5 0 1016.65 2a7.5 7.5 0 000 14.65z" />
        </svg>
      </div>

      {/* Empty state / Grid */}
      {filteredBillboards.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-slate-200">
          <svg className="w-12 h-12 mx-auto mb-3 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
          </svg>
          <p className="text-slate-900 font-medium">
            {allBillboards.length === 0 ? "No billboards yet" : "No billboards match your search"}
          </p>
          <p className="text-slate-500 text-sm">
            {allBillboards.length === 0 ? "Add your first billboard to get started" : "Try a different keyword"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredBillboards.map((billboard) => (
            <BillboardCard key={billboard.id} billboard={billboard} />
          ))}
        </div>
      )}
    </div>
  );
}

function BillboardCard({ billboard }: { billboard: Billboard }) {
  return (
    <div className="group bg-white rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-sm transition-all overflow-hidden">
      <Link to={`/cms/billboards/${billboard.id}`} className="block">
        <div className="aspect-video bg-slate-100 overflow-hidden">
          {billboard.photoUrl ? (
            <img
              src={billboard.photoUrl}
              alt={billboard.name}
              className="h-full w-full object-cover transition-transform group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-slate-300">
              <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
          )}
        </div>
      </Link>

      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <Link
              to={`/cms/billboards/${billboard.id}`}
              className="block text-base font-medium text-slate-900 hover:text-slate-600 transition-colors truncate"
            >
              {billboard.name}
            </Link>
            <p className="text-sm text-slate-500 truncate mt-0.5">{billboard.location}</p>
          </div>
          <Link
            to={`/cms/billboards/${billboard.id}/edit`}
            className="w-8 h-8 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg flex items-center justify-center transition-colors opacity-0 group-hover:opacity-100 shrink-0"
            aria-label="Edit billboard"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </Link>
        </div>

        <div className="flex items-center gap-2 mt-3 text-xs text-slate-500">
          <span className="px-2 py-1 bg-slate-100 rounded-md font-medium text-slate-700">
            {billboard.dimension}
          </span>
          <span className="px-2 py-1 bg-slate-100 rounded-md font-medium text-slate-700">
            {billboard.aspectRatio}
          </span>
        </div>
      </div>
    </div>
  );
}

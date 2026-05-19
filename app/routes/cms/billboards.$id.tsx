import { useEffect, useState } from "react";
import { useParams, Link, Navigate } from "react-router";
import type { Billboard } from "~/lib/bidding-data";
import { BILLBOARDS } from "~/lib/bidding-data";
import { findUserBillboard } from "~/lib/billboards-store";

type LookupState =
  | { status: "loading" }
  | { status: "found"; billboard: Billboard }
  | { status: "missing" };

export default function CMSBillboardDetail() {
  const { id } = useParams();
  const staticBillboard = BILLBOARDS.find((item) => item.id === id);

  const [lookup, setLookup] = useState<LookupState>(() =>
    staticBillboard
      ? { status: "found", billboard: staticBillboard }
      : { status: "loading" },
  );

  useEffect(() => {
    if (staticBillboard || !id) return;
    const userBillboard = findUserBillboard(id);
    setLookup(
      userBillboard
        ? { status: "found", billboard: userBillboard }
        : { status: "missing" },
    );
  }, [id, staticBillboard]);

  if (lookup.status === "loading") {
    return <div className="p-8 text-sm text-slate-500">Loading billboard…</div>;
  }

  if (lookup.status === "missing") {
    return <Navigate to="/cms/billboards" replace />;
  }

  const billboard = lookup.billboard;

  return (
    <div className="p-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to="/cms/billboards"
            className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to billboards
          </Link>
          <h1 className="mt-4 text-3xl font-semibold text-slate-900">{billboard.name}</h1>
          <p className="mt-2 text-sm text-slate-500">Rich details, quick actions, and a clean edit flow for this billboard.</p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            to={`/cms/billboards/${billboard.id}/edit`}
            className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-50 transition-colors"
          >
            Edit billboard
          </Link>
          <Link
            to={`/bidding/${billboard.id}`}
            className="inline-flex items-center justify-center rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors"
          >
            Open ad bidding
          </Link>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_0.95fr]">
        <section className="rounded-3xl overflow-hidden border border-slate-200 bg-white shadow-sm">
          <div className="relative h-80 w-full">
            <img
              src={billboard.photoUrl}
              alt={billboard.name}
              className="object-cover w-full h-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 to-transparent" />
            <div className="absolute bottom-6 left-6 text-white">
              <p className="text-xs uppercase tracking-[0.24em] text-slate-300">{billboard.location}</p>
              <h2 className="text-3xl font-semibold leading-tight">{billboard.name}</h2>
            </div>
          </div>

          <div className="p-6 space-y-5">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-3xl bg-slate-50 p-5 border border-slate-200">
                <p className="text-xs uppercase tracking-wide text-slate-400">Dimension</p>
                <p className="mt-3 text-2xl font-semibold text-slate-900">{billboard.dimension}</p>
              </div>
              <div className="rounded-3xl bg-slate-50 p-5 border border-slate-200">
                <p className="text-xs uppercase tracking-wide text-slate-400">Aspect ratio</p>
                <p className="mt-3 text-2xl font-semibold text-slate-900">{billboard.aspectRatio}</p>
              </div>
              <div className="rounded-3xl bg-slate-50 p-5 border border-slate-200">
                <p className="text-xs uppercase tracking-wide text-slate-400">Location</p>
                <p className="mt-3 text-2xl font-semibold text-slate-900">{billboard.location}</p>
              </div>
            </div>

            <div className="rounded-3xl bg-slate-50 p-5 border border-slate-200">
              <h3 className="text-sm uppercase tracking-[0.24em] text-slate-400">Board summary</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                This billboard is configured for {billboard.dimension} creative with a {billboard.aspectRatio} aspect ratio. Use the edit page to adjust the display name, image, or location.
              </p>
            </div>
          </div>
        </section>

        <aside className="space-y-4">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">Quick details</h2>
            <div className="mt-4 space-y-3 text-sm text-slate-600">
              <div className="flex items-center justify-between gap-4 rounded-2xl bg-slate-50 px-4 py-3">
                <span className="text-slate-500">Billboard name</span>
                <span className="font-semibold text-slate-900">{billboard.name}</span>
              </div>
              <div className="flex items-center justify-between gap-4 rounded-2xl bg-slate-50 px-4 py-3">
                <span className="text-slate-500">Dimension</span>
                <span className="font-semibold text-slate-900">{billboard.dimension}</span>
              </div>
              <div className="flex items-center justify-between gap-4 rounded-2xl bg-slate-50 px-4 py-3">
                <span className="text-slate-500">Aspect ratio</span>
                <span className="font-semibold text-slate-900">{billboard.aspectRatio}</span>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">Actions</h2>
            <div className="mt-4 grid gap-3">
              <Link
                to={`/cms/billboards/${billboard.id}/edit`}
                className="block rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white text-center hover:bg-slate-800 transition-colors"
              >
                Edit billboard
              </Link>
              <Link
                to={`/admin/play-requests/${billboard.id}`}
                className="block rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 text-center hover:bg-slate-50 transition-colors"
              >
                View play requests
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

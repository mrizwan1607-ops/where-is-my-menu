import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import type { Billboard } from "~/lib/bidding-data";
import { BILLBOARDS } from "~/lib/bidding-data";
import { findUserBillboard, removeUserBillboard, updateUserBillboard } from "~/lib/billboards-store";

type BillboardForm = Omit<Billboard, "id">;

const emptyForm: BillboardForm = {
  name: "",
  location: "",
  dimension: "",
  aspectRatio: "",
  photoUrl: "",
  videoUrl: "",
};

function toForm(billboard: Billboard): BillboardForm {
  return {
    name: billboard.name,
    location: billboard.location,
    dimension: billboard.dimension,
    aspectRatio: billboard.aspectRatio,
    photoUrl: billboard.photoUrl,
    videoUrl: billboard.videoUrl ?? "",
  };
}

type LookupState =
  | { status: "loading" }
  | { status: "found"; billboard: Billboard; isUserBillboard: boolean }
  | { status: "missing" };

export default function CMSBillboardEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const staticBillboard = BILLBOARDS.find((item) => item.id === id);

  const [lookup, setLookup] = useState<LookupState>(() =>
    staticBillboard
      ? { status: "found", billboard: staticBillboard, isUserBillboard: false }
      : { status: "loading" },
  );
  const [form, setForm] = useState<BillboardForm>(() =>
    staticBillboard ? toForm(staticBillboard) : emptyForm,
  );
  const [saved, setSaved] = useState(false);
  const [previewEditing, setPreviewEditing] = useState(false);
  const [previewHeight, setPreviewHeight] = useState(192);
  const [previewWidth, setPreviewWidth] = useState(100);
  const previewContainerRef = useRef<HTMLDivElement>(null);

  const handleResizeStart = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const container = previewContainerRef.current;
    if (!container) return;
    const containerWidth = container.getBoundingClientRect().width;
    if (containerWidth <= 0) return;
    const startX = event.clientX;
    const startY = event.clientY;
    const startWidth = previewWidth;
    const startHeight = previewHeight;
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);

    const onMove = (moveEvent: PointerEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaY = moveEvent.clientY - startY;
      const nextWidth = Math.max(25, Math.min(100, startWidth + (deltaX / containerWidth) * 100));
      const nextHeight = Math.max(96, Math.min(384, startHeight + deltaY));
      setPreviewWidth(Math.round(nextWidth));
      setPreviewHeight(Math.round(nextHeight));
    };

    const onEnd = () => {
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onEnd);
      handle.removeEventListener("pointercancel", onEnd);
      if (handle.hasPointerCapture(event.pointerId)) {
        handle.releasePointerCapture(event.pointerId);
      }
    };

    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onEnd);
    handle.addEventListener("pointercancel", onEnd);
  };

  useEffect(() => {
    if (staticBillboard || !id) return;
    const userBillboard = findUserBillboard(id);
    if (userBillboard) {
      setLookup({ status: "found", billboard: userBillboard, isUserBillboard: true });
      setForm(toForm(userBillboard));
    } else {
      setLookup({ status: "missing" });
    }
  }, [id, staticBillboard]);

  if (lookup.status === "loading") {
    return (
      <div className="p-8 text-sm text-slate-500">Loading billboard…</div>
    );
  }

  if (lookup.status === "missing") {
    return <Navigate to="/cms/billboards" replace />;
  }

  const { billboard, isUserBillboard } = lookup;

  const handleChange = (field: keyof BillboardForm) => (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
    setSaved(false);
  };

  const handlePhotoFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") return;
      setForm((prev) => ({ ...prev, photoUrl: result }));
      setSaved(false);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isUserBillboard) {
      const updated = updateUserBillboard(billboard.id, form);
      if (updated) {
        setLookup({ status: "found", billboard: updated, isUserBillboard: true });
      }
    }
    setSaved(true);
  };

  const handleDelete = () => {
    if (!isUserBillboard) return;
    const confirmed = window.confirm(
      `Delete billboard "${billboard.name}"? This cannot be undone.`,
    );
    if (!confirmed) return;
    removeUserBillboard(billboard.id);
    navigate("/cms/billboards");
  };

  const isValid = Boolean(
    form.name.trim() &&
      form.location.trim() &&
      form.dimension.trim() &&
      form.aspectRatio.trim(),
  );

  return (
    <div className="p-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-slate-900">Edit billboard</h1>
          <p className="mt-2 text-slate-500 max-w-2xl">
            Adjust the billboard details and preview the updated card before saving.
          </p>
        </div>
        <Link
          to={`/cms/billboards/${billboard.id}`}
          className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
        >
          Back to details
        </Link>
      </div>

      {saved && (
        <div className="mb-6 rounded-3xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          {isUserBillboard
            ? "Changes saved."
            : "Changes saved successfully. This form is a UI prototype; connect it to your API to persist edits."}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.25fr_0.85fr]">
        <form onSubmit={handleSubmit} className="space-y-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Billboard name">
              <input
                value={form.name}
                onChange={handleChange("name")}
                className="w-full rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-200"
              />
            </Field>
            <Field label="Location">
              <input
                value={form.location}
                onChange={handleChange("location")}
                className="w-full rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-200"
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Dimension">
              <input
                value={form.dimension}
                onChange={handleChange("dimension")}
                className="w-full rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-200"
              />
            </Field>
            <Field label="Aspect ratio">
              <input
                value={form.aspectRatio}
                onChange={handleChange("aspectRatio")}
                className="w-full rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-200"
              />
            </Field>
          </div>

          <Field label="Image">
            <div className="space-y-3">
              <input
                value={form.photoUrl.startsWith("data:") ? "" : form.photoUrl}
                onChange={handleChange("photoUrl")}
                placeholder="Paste an image URL or upload below"
                className="w-full rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-200"
              />
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50">
                  {form.photoUrl ? "Replace image" : "Upload image"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoFile}
                    className="sr-only"
                  />
                </label>
                {form.photoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setForm((prev) => ({ ...prev, photoUrl: "" }));
                      setSaved(false);
                    }}
                    className="text-sm font-medium text-slate-500 transition-colors hover:text-slate-900"
                  >
                    Remove
                  </button>
                )}
                {form.photoUrl.startsWith("data:") && (
                  <span className="text-xs text-slate-500">Using uploaded image</span>
                )}
              </div>
            </div>
          </Field>

          <Field label="Video URL (optional)">
            <input
              value={form.videoUrl ?? ""}
              onChange={handleChange("videoUrl")}
              className="w-full rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-200"
            />
          </Field>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500">Save changes to update the billboard metadata and preview.</p>
            <div className="flex items-center gap-3">
              {isUserBillboard && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-white px-4 py-3 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3" />
                  </svg>
                  Delete
                </button>
              )}
              <button
                type="submit"
                disabled={!isValid}
                className="inline-flex items-center justify-center rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
              >
                Save changes
              </button>
            </div>
          </div>
        </form>

        <aside className="space-y-4">
          <div className="rounded-3xl border border-slate-200 bg-slate-950 p-6 text-white shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Live preview</p>
              <button
                type="button"
                onClick={() => setPreviewEditing((value) => !value)}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800"
              >
                {previewEditing ? (
                  <>
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Done
                  </>
                ) : (
                  <>
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    Edit
                  </>
                )}
              </button>
            </div>

            {previewEditing ? (
              <>
                <div ref={previewContainerRef} className="mt-4 relative">
                  <label className="block cursor-pointer overflow-hidden rounded-3xl bg-slate-900">
                    {form.photoUrl ? (
                      <img
                        src={form.photoUrl}
                        alt="Billboard preview"
                        style={{ height: `${previewHeight}px`, width: `${previewWidth}%` }}
                        className="object-contain bg-slate-900 transition-opacity hover:opacity-90"
                      />
                    ) : (
                      <div
                        style={{ height: `${previewHeight}px` }}
                        className="flex items-center justify-center bg-slate-800 text-slate-400 hover:bg-slate-700"
                      >
                        Click to upload an image
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoFile}
                      className="sr-only"
                    />
                  </label>
                  {form.photoUrl && (
                    <div
                      onPointerDown={handleResizeStart}
                      role="slider"
                      aria-label="Drag to resize preview"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={previewWidth}
                      tabIndex={0}
                      style={{
                        left: `calc(${previewWidth}% - 14px)`,
                        top: `${previewHeight - 14}px`,
                      }}
                      className="absolute z-10 flex h-7 w-7 cursor-nwse-resize items-center justify-center rounded-full bg-white shadow-md ring-2 ring-slate-900 hover:scale-110 transition-transform touch-none"
                    >
                      <svg className="w-3.5 h-3.5 text-slate-900" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 20l16-16M10 20h10V10" />
                      </svg>
                    </div>
                  )}
                </div>
                <div className="mt-3 space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="w-12 text-xs uppercase tracking-[0.18em] text-slate-500">Height</span>
                    <input
                      type="range"
                      min={96}
                      max={384}
                      step={4}
                      value={previewHeight}
                      onChange={(event) => setPreviewHeight(Number(event.target.value))}
                      className="flex-1 accent-slate-200"
                      aria-label="Preview height"
                    />
                    <span className="w-14 text-right text-xs tabular-nums text-slate-400">{previewHeight}px</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="w-12 text-xs uppercase tracking-[0.18em] text-slate-500">Width</span>
                    <input
                      type="range"
                      min={25}
                      max={100}
                      step={1}
                      value={previewWidth}
                      onChange={(event) => setPreviewWidth(Number(event.target.value))}
                      className="flex-1 accent-slate-200"
                      aria-label="Preview width"
                    />
                    <span className="w-14 text-right text-xs tabular-nums text-slate-400">{previewWidth}%</span>
                  </div>
                </div>
              </>
            ) : (
              <div className="mt-4 overflow-hidden rounded-3xl bg-slate-900">
                {form.photoUrl ? (
                  <img
                    src={form.photoUrl}
                    alt="Billboard preview"
                    style={{ height: `${previewHeight}px`, width: `${previewWidth}%` }}
                    className="object-contain bg-slate-900"
                  />
                ) : (
                  <div
                    style={{ height: `${previewHeight}px` }}
                    className="flex items-center justify-center bg-slate-800 text-slate-400"
                  >
                    Preview image will appear here
                  </div>
                )}
              </div>
            )}

            <div className="mt-4 space-y-3 text-sm text-slate-300">
              {previewEditing ? (
                <>
                  <PreviewField label="Name">
                    <input
                      autoFocus
                      value={form.name}
                      onChange={handleChange("name")}
                      placeholder={billboard.name}
                      className="w-full bg-transparent font-semibold text-white outline-none placeholder:text-slate-500 border-b border-slate-700 focus:border-slate-400 transition-colors"
                    />
                  </PreviewField>
                  <PreviewField label="Location">
                    <input
                      value={form.location}
                      onChange={handleChange("location")}
                      placeholder={billboard.location}
                      className="w-full bg-transparent font-semibold text-white outline-none placeholder:text-slate-500 border-b border-slate-700 focus:border-slate-400 transition-colors"
                    />
                  </PreviewField>
                  <PreviewField label="Specs">
                    <div className="flex items-center gap-2">
                      <input
                        value={form.dimension}
                        onChange={handleChange("dimension")}
                        placeholder={billboard.dimension}
                        className="min-w-0 flex-1 bg-transparent font-semibold text-white outline-none placeholder:text-slate-500 border-b border-slate-700 focus:border-slate-400 transition-colors"
                      />
                      <span className="text-slate-500">•</span>
                      <input
                        value={form.aspectRatio}
                        onChange={handleChange("aspectRatio")}
                        placeholder={billboard.aspectRatio}
                        className="min-w-0 flex-1 bg-transparent font-semibold text-white outline-none placeholder:text-slate-500 border-b border-slate-700 focus:border-slate-400 transition-colors"
                      />
                    </div>
                  </PreviewField>
                </>
              ) : (
                <>
                  <PreviewField label="Name">
                    <p className="font-semibold text-white">{form.name || billboard.name}</p>
                  </PreviewField>
                  <PreviewField label="Location">
                    <p className="font-semibold text-white">{form.location || billboard.location}</p>
                  </PreviewField>
                  <PreviewField label="Specs">
                    <p className="font-semibold text-white">
                      {(form.dimension || billboard.dimension)} • {(form.aspectRatio || billboard.aspectRatio)}
                    </p>
                  </PreviewField>
                </>
              )}
            </div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-slate-900">Helpful note</p>
            <p className="mt-2 text-sm text-slate-500">
              Click <span className="font-medium text-slate-700">Edit</span> on the preview to change fields inline. Both the preview and the form stay in sync.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function PreviewField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-slate-400">{label}</p>
      <div className="mt-0.5">{children}</div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="space-y-2 text-sm text-slate-700">
      <span className="font-semibold">{label}</span>
      {children}
    </label>
  );
}

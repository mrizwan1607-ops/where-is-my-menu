import { useState } from "react";
import { Link, useNavigate } from "react-router";
import type { Billboard } from "~/lib/bidding-data";
import { addUserBillboard } from "~/lib/billboards-store";

type BillboardForm = Omit<Billboard, "id">;

const initialFormState: BillboardForm = {
  name: "",
  location: "",
  dimension: "",
  aspectRatio: "",
  photoUrl: "",
  videoUrl: "",
};

export default function CMSBillboardsCreate() {
  const navigate = useNavigate();
  const [form, setForm] = useState<BillboardForm>(initialFormState);
  const [saved, setSaved] = useState(false);
  const [previewHeight, setPreviewHeight] = useState(192);
  const [previewWidth, setPreviewWidth] = useState(100);
  const [resizingPreview, setResizingPreview] = useState(false);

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
    addUserBillboard(form);
    setSaved(true);
    navigate("/cms/billboards");
  };

  const isValid = Boolean(
    form.name.trim() && form.location.trim() && form.dimension.trim() && form.aspectRatio.trim(),
  );

  return (
    <div className="p-8 max-w-5xl">
      {/* Header */}
      <div className="mb-6">
        <Link
          to="/cms/billboards"
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 transition-colors mb-3"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" />
          </svg>
          Billboards
        </Link>
        <h1 className="text-2xl font-semibold text-slate-900">Create billboard</h1>
        <p className="text-slate-500 mt-1">Add a new billboard to your inventory</p>
      </div>

      {/* Success notice */}
      {saved && (
        <div className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Billboard saved. (Prototype — wire up backend to persist.)
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl border border-slate-200 p-6 space-y-5"
        >
          <Field label="Name" required>
            <input
              value={form.name}
              onChange={handleChange("name")}
              placeholder="Main Street LED"
              className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent"
            />
          </Field>

          <Field label="Location" required>
            <input
              value={form.location}
              onChange={handleChange("location")}
              placeholder="Downtown intersection"
              className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent"
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Dimension" required>
              <input
                value={form.dimension}
                onChange={handleChange("dimension")}
                placeholder="1920x1080"
                className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent"
              />
            </Field>
            <Field label="Aspect ratio" required>
              <input
                value={form.aspectRatio}
                onChange={handleChange("aspectRatio")}
                placeholder="16:9"
                className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent"
              />
            </Field>
          </div>

          <Field label="Image">
            <div className="space-y-2.5">
              <input
                value={form.photoUrl.startsWith("data:") ? "" : form.photoUrl}
                onChange={handleChange("photoUrl")}
                placeholder="Paste an image URL or upload below"
                className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent"
              />
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                  </svg>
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

          <Field label="Video URL">
            <input
              value={form.videoUrl}
              onChange={handleChange("videoUrl")}
              placeholder="https://example.com/ad-preview.mp4"
              className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent"
            />
          </Field>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <Link
              to="/cms/billboards"
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-medium transition-colors"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={!isValid}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-medium transition-colors disabled:bg-slate-300 disabled:cursor-not-allowed"
            >
              Save billboard
            </button>
          </div>
        </form>

        {/* Preview */}
        <aside className="bg-white rounded-xl border border-slate-200 p-5 h-fit lg:sticky lg:top-6">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-900">Preview</p>
            <span className="text-[10px] uppercase tracking-[0.18em] text-slate-400">Click to edit</span>
          </div>
          {form.photoUrl ? (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => setResizingPreview((value) => !value)}
                className={`block w-full overflow-hidden rounded-lg bg-slate-100 transition-shadow ${resizingPreview ? "ring-2 ring-slate-900" : "hover:ring-2 hover:ring-slate-300"}`}
                aria-label={resizingPreview ? "Done resizing" : "Click to resize image"}
              >
                <img
                  src={form.photoUrl}
                  alt="Billboard preview"
                  style={{ height: `${previewHeight}px`, width: `${previewWidth}%` }}
                  className="object-contain bg-slate-100"
                />
              </button>
              {resizingPreview && (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="w-12 text-[10px] uppercase tracking-[0.18em] text-slate-400">Height</span>
                    <input
                      type="range"
                      min={96}
                      max={384}
                      step={4}
                      value={previewHeight}
                      onChange={(event) => setPreviewHeight(Number(event.target.value))}
                      className="flex-1 accent-slate-900"
                      aria-label="Preview height"
                    />
                    <span className="w-14 text-right text-xs tabular-nums text-slate-500">{previewHeight}px</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="w-12 text-[10px] uppercase tracking-[0.18em] text-slate-400">Width</span>
                    <input
                      type="range"
                      min={25}
                      max={100}
                      step={1}
                      value={previewWidth}
                      onChange={(event) => setPreviewWidth(Number(event.target.value))}
                      className="flex-1 accent-slate-900"
                      aria-label="Preview width"
                    />
                    <span className="w-14 text-right text-xs tabular-nums text-slate-500">{previewWidth}%</span>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setResizingPreview(false)}
                      className="rounded-full bg-slate-900 px-3 py-1 text-xs font-medium text-white hover:bg-slate-800 transition-colors"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <label
              style={{ height: `${previewHeight}px` }}
              className="mt-3 flex cursor-pointer items-center justify-center rounded-lg bg-slate-100 text-slate-400 transition-colors hover:bg-slate-50 hover:text-slate-600"
            >
              <div className="flex flex-col items-center gap-1.5">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span className="text-xs">Click to upload</span>
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoFile}
                className="sr-only"
              />
            </label>
          )}
          <div className="mt-4 space-y-2.5 text-sm">
            <input
              value={form.name}
              onChange={handleChange("name")}
              placeholder="Billboard name"
              className="w-full bg-transparent font-medium text-slate-900 outline-none placeholder:text-slate-400 placeholder:font-normal border-b border-transparent hover:border-slate-200 focus:border-slate-900 transition-colors"
            />
            <input
              value={form.location}
              onChange={handleChange("location")}
              placeholder="Location"
              className="w-full bg-transparent text-slate-500 outline-none placeholder:text-slate-400 border-b border-transparent hover:border-slate-200 focus:border-slate-900 transition-colors"
            />
            <div className="flex items-center gap-2 pt-1">
              <input
                value={form.dimension}
                onChange={handleChange("dimension")}
                placeholder="Dimension"
                className="min-w-0 flex-1 px-2 py-1 bg-slate-100 rounded-md text-xs font-medium text-slate-700 outline-none placeholder:text-slate-400 placeholder:font-normal focus:bg-slate-200 transition-colors"
              />
              <input
                value={form.aspectRatio}
                onChange={handleChange("aspectRatio")}
                placeholder="Aspect ratio"
                className="min-w-0 flex-1 px-2 py-1 bg-slate-100 rounded-md text-xs font-medium text-slate-700 outline-none placeholder:text-slate-400 placeholder:font-normal focus:bg-slate-200 transition-colors"
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700 block mb-1.5">
        {label}
        {required && <span className="text-slate-400 ml-1">*</span>}
      </span>
      {children}
    </label>
  );
}

import { useState } from "react";
import { useRevalidator } from "react-router";
import type { Route } from "./+types/plans";
import { requireSuperAdmin } from "~/lib/auth";
import { listPlansAdmin } from "~/lib/db";
import type { PlanRow } from "~/lib/db";
import { apiFetch } from "~/lib/api-client";

export async function loader({ request, context }: Route.LoaderArgs) {
  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  if (!jwtSecret) {
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 },
    );
  }

  try {
    await requireSuperAdmin(request, jwtSecret, context.cloudflare.env.DB);
  } catch (error) {
    if (error instanceof Response) throw error;
    throw new Response("Forbidden", { status: 403 });
  }

  const db = context.cloudflare.env.DB;
  const plans = await listPlansAdmin(db);

  return { plans };
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

function formatLimit(value: number): string {
  return value === -1 ? "Unlimited" : String(value);
}

function bytesToGb(bytes: number): string {
  return (bytes / (1024 * 1024 * 1024)).toFixed(1);
}

function gbToBytes(gb: number): number {
  return Math.round(gb * 1024 * 1024 * 1024);
}

export default function PlansManagement({ loaderData }: Route.ComponentProps) {
  const { plans } = loaderData;
  const revalidator = useRevalidator();
  const [editingPlan, setEditingPlan] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);

  const startEditing = (plan: PlanRow) => {
    setEditingPlan(plan.id);
    setEditValues({
      storageGb: bytesToGb(plan.storage_limit_bytes),
      screenLimit: String(plan.screen_limit),
      mediaLimit: String(plan.media_limit),
      userLimit: String(plan.user_limit),
    });
  };

  const handleSave = async (planId: string) => {
    setSaving(true);
    try {
      const res = await apiFetch("/api/admin/plans", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: planId,
          storageLimitBytes: gbToBytes(parseFloat(editValues.storageGb || "1")),
          screenLimit: parseInt(editValues.screenLimit || "3", 10),
          mediaLimit: parseInt(editValues.mediaLimit || "50", 10),
          userLimit: parseInt(editValues.userLimit || "1", 10),
        }),
      });
      if (res.ok) {
        setEditingPlan(null);
        revalidator.revalidate();
      } else {
        const data = (await res.json()) as { error?: string };
        alert(data.error || "Failed to update plan");
      }
    } catch {
      alert("Failed to update plan");
    } finally {
      setSaving(false);
    }
  };

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCreating(true);
    const form = new FormData(e.currentTarget);
    try {
      const res = await apiFetch("/api/admin/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: form.get("id"),
          name: form.get("name"),
          storageLimitBytes: gbToBytes(parseFloat(form.get("storageGb") as string || "1")),
          screenLimit: parseInt(form.get("screenLimit") as string || "3", 10),
          mediaLimit: parseInt(form.get("mediaLimit") as string || "50", 10),
          userLimit: parseInt(form.get("userLimit") as string || "1", 10),
        }),
      });
      if (res.ok) {
        setShowCreateModal(false);
        revalidator.revalidate();
      } else {
        const data = (await res.json()) as { error?: string };
        alert(data.error || "Failed to create plan");
      }
    } catch {
      alert("Failed to create plan");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Plans & Tiers</h1>
          <p className="text-slate-500 mt-1">
            Manage subscription plans and limits
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium transition-colors"
        >
          + Create Plan
        </button>
      </div>

      <p className="text-xs text-slate-400 mb-4">
        Note: A value of -1 means unlimited.
      </p>

      {/* Plans Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                <th className="text-left px-5 py-3 font-medium text-slate-600">Plan</th>
                <th className="text-left px-5 py-3 font-medium text-slate-600">Storage</th>
                <th className="text-left px-5 py-3 font-medium text-slate-600">Screens</th>
                <th className="text-left px-5 py-3 font-medium text-slate-600">Media</th>
                <th className="text-left px-5 py-3 font-medium text-slate-600">Users</th>
                <th className="text-left px-5 py-3 font-medium text-slate-600">Tenants</th>
                <th className="text-right px-5 py-3 font-medium text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {plans.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                    No plans configured. Run migration 0007_plans.sql first.
                  </td>
                </tr>
              ) : (
                plans.map((plan) => (
                  <tr key={plan.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{plan.name}</p>
                      <p className="text-xs text-slate-400 font-mono">{plan.id}</p>
                    </td>
                    <td className="px-5 py-3">
                      {editingPlan === plan.id ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            step="0.1"
                            value={editValues.storageGb}
                            onChange={(e) =>
                              setEditValues((v) => ({ ...v, storageGb: e.target.value }))
                            }
                            className="w-20 px-2 py-1 border border-slate-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                          <span className="text-xs text-slate-400">GB</span>
                        </div>
                      ) : (
                        <span className="text-slate-700">{formatBytes(plan.storage_limit_bytes)}</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      {editingPlan === plan.id ? (
                        <input
                          type="number"
                          value={editValues.screenLimit}
                          onChange={(e) =>
                            setEditValues((v) => ({ ...v, screenLimit: e.target.value }))
                          }
                          className="w-20 px-2 py-1 border border-slate-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      ) : (
                        <span className={plan.screen_limit === -1 ? "text-indigo-600 font-medium" : "text-slate-700"}>
                          {formatLimit(plan.screen_limit)}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      {editingPlan === plan.id ? (
                        <input
                          type="number"
                          value={editValues.mediaLimit}
                          onChange={(e) =>
                            setEditValues((v) => ({ ...v, mediaLimit: e.target.value }))
                          }
                          className="w-20 px-2 py-1 border border-slate-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      ) : (
                        <span className={plan.media_limit === -1 ? "text-indigo-600 font-medium" : "text-slate-700"}>
                          {formatLimit(plan.media_limit)}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      {editingPlan === plan.id ? (
                        <input
                          type="number"
                          value={editValues.userLimit}
                          onChange={(e) =>
                            setEditValues((v) => ({ ...v, userLimit: e.target.value }))
                          }
                          className="w-20 px-2 py-1 border border-slate-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      ) : (
                        <span className="text-slate-700">{formatLimit(plan.user_limit)}</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-xs font-medium">
                        {plan.tenant_count}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      {editingPlan === plan.id ? (
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setEditingPlan(null)}
                            className="px-3 py-1.5 text-xs border border-slate-300 text-slate-600 rounded-lg hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => handleSave(plan.id)}
                            disabled={saving}
                            className="px-3 py-1.5 text-xs bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium disabled:opacity-50"
                          >
                            {saving ? "Saving..." : "Save"}
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => startEditing(plan)}
                          className="px-3 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium transition-colors"
                        >
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Plan Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Create New Plan</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Plan ID</label>
                <input
                  name="id"
                  required
                  pattern="[a-z0-9_-]+"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="e.g. business"
                />
                <p className="text-xs text-slate-400 mt-1">Lowercase, no spaces</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Display Name</label>
                <input
                  name="name"
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="e.g. Business"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Storage (GB)</label>
                  <input
                    name="storageGb"
                    type="number"
                    step="0.1"
                    defaultValue="1"
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Screen Limit</label>
                  <input
                    name="screenLimit"
                    type="number"
                    defaultValue="3"
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Media Limit</label>
                  <input
                    name="mediaLimit"
                    type="number"
                    defaultValue="50"
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">User Limit</label>
                  <input
                    name="userLimit"
                    type="number"
                    defaultValue="1"
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <p className="text-xs text-slate-400">Use -1 for unlimited.</p>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium disabled:opacity-50"
                >
                  {creating ? "Creating..." : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

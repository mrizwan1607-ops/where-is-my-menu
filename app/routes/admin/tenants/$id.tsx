import { useState } from "react";
import { useNavigate } from "react-router";
import type { Route } from "./+types/$id";
import { requireSuperAdmin } from "~/lib/auth";
import { getTenantDetailAdmin, listPlansAdmin } from "~/lib/db";
import type { AdminTenantDetail, PlanRow } from "~/lib/db";
import { apiFetch } from "~/lib/api-client";

export async function loader({ request, context, params }: Route.LoaderArgs) {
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
  const tenantId = params.id;

  const [tenant, plans] = await Promise.all([
    getTenantDetailAdmin(db, tenantId),
    listPlansAdmin(db).catch(() => [] as PlanRow[]),
  ]);

  if (!tenant) {
    throw new Response("Tenant not found", { status: 404 });
  }

  return { tenant, plans };
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

export default function TenantDetail({ loaderData }: Route.ComponentProps) {
  const { tenant: initialTenant, plans } = loaderData;
  const navigate = useNavigate();
  const [tenant, setTenant] = useState<AdminTenantDetail>(initialTenant);
  const [saving, setSaving] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmName, setDeleteConfirmName] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [tempPassword, setTempPassword] = useState<string | null>(null);

  // Edit form state
  const [editName, setEditName] = useState(tenant.name);
  const [editPlan, setEditPlan] = useState(tenant.plan_id || "free");
  const [editStatus, setEditStatus] = useState(tenant.status || "active");
  const [editScreenLimit, setEditScreenLimit] = useState<string>(
    tenant.screen_limit_override?.toString() || ""
  );
  const [editMediaLimit, setEditMediaLimit] = useState<string>(
    tenant.media_limit_override?.toString() || ""
  );

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await apiFetch(`/api/admin/tenants/${tenant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          planId: editPlan,
          status: editStatus,
          screenLimitOverride: editScreenLimit ? parseInt(editScreenLimit, 10) : null,
          mediaLimitOverride: editMediaLimit ? parseInt(editMediaLimit, 10) : null,
        }),
      });
      if (res.ok) {
        const updated = (await res.json()) as AdminTenantDetail;
        setTenant(updated);
      } else {
        const data = (await res.json()) as { error?: string };
        alert(data.error || "Failed to update tenant");
      }
    } catch {
      alert("Failed to update tenant");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (deleteConfirmName !== tenant.name) return;
    setDeleting(true);
    try {
      const res = await apiFetch(`/api/admin/tenants/${tenant.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        navigate("/admin/tenants");
      } else {
        const data = (await res.json()) as { error?: string };
        alert(data.error || "Failed to delete tenant");
      }
    } catch {
      alert("Failed to delete tenant");
    } finally {
      setDeleting(false);
    }
  };

  const handleResetPassword = async (userId: string) => {
    if (!confirm("Reset this user's password? They will receive a temporary password.")) return;
    try {
      const res = await apiFetch(`/api/admin/tenants/${tenant.id}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (res.ok) {
        const data = (await res.json()) as { tempPassword: string };
        setTempPassword(data.tempPassword);
      } else {
        const data = (await res.json()) as { error?: string };
        alert(data.error || "Failed to reset password");
      }
    } catch {
      alert("Failed to reset password");
    }
  };

  const handleForceLogout = async (userId: string) => {
    if (!confirm("Force logout this user? All their sessions will be invalidated.")) return;
    try {
      const res = await apiFetch(`/api/admin/tenants/${tenant.id}/force-logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (res.ok) {
        alert("User sessions invalidated.");
      } else {
        const data = (await res.json()) as { error?: string };
        alert(data.error || "Failed to force logout");
      }
    } catch {
      alert("Failed to force logout");
    }
  };

  const storagePercent = Math.min(
    100,
    (tenant.storage_used_bytes / Math.max(1, tenant.storage_limit_bytes)) * 100
  );

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => navigate("/admin/tenants")}
          className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
        >
          <svg className="w-5 h-5 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-semibold text-slate-900">{tenant.name}</h1>
          <p className="text-sm text-slate-500 font-mono">{tenant.id}</p>
        </div>
        <button
          onClick={() => setShowDeleteModal(true)}
          className="px-4 py-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-sm font-medium transition-colors"
        >
          Delete Tenant
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column - Info and Edit */}
        <div className="lg:col-span-1 space-y-6">
          {/* Stats */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Usage</h2>

            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-slate-600">Storage</span>
                <span className="text-slate-900 font-medium">
                  {formatBytes(tenant.storage_used_bytes)} / {formatBytes(tenant.storage_limit_bytes)}
                </span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full">
                <div
                  className={`h-2 rounded-full ${storagePercent > 90 ? "bg-red-500" : storagePercent > 70 ? "bg-amber-500" : "bg-indigo-500"}`}
                  style={{ width: `${storagePercent}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-slate-50 rounded-lg">
                <p className="text-xl font-semibold text-slate-900">{tenant.screen_count}</p>
                <p className="text-xs text-slate-500">Screens ({tenant.screen_online_count} online)</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg">
                <p className="text-xl font-semibold text-slate-900">{tenant.media_count}</p>
                <p className="text-xs text-slate-500">Media Files</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg">
                <p className="text-xl font-semibold text-slate-900">{tenant.playlist_count}</p>
                <p className="text-xs text-slate-500">Playlists</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg">
                <p className="text-xl font-semibold text-slate-900">{tenant.users.length}</p>
                <p className="text-xs text-slate-500">Users</p>
              </div>
            </div>
          </div>

          {/* Edit Form */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Settings</h2>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Name</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Plan</label>
              <select
                value={editPlan}
                onChange={(e) => setEditPlan(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
                {plans.length === 0 && <option value="free">Free</option>}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Screen Limit Override
                <span className="text-slate-400 font-normal"> (blank = plan default)</span>
              </label>
              <input
                type="number"
                value={editScreenLimit}
                onChange={(e) => setEditScreenLimit(e.target.value)}
                placeholder="Plan default"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Media Limit Override
                <span className="text-slate-400 font-normal"> (blank = plan default)</span>
              </label>
              <input
                type="number"
                value={editMediaLimit}
                onChange={(e) => setEditMediaLimit(e.target.value)}
                placeholder="Plan default"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium disabled:opacity-50 transition-colors"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>

        {/* Right column - Users */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl border border-slate-200">
            <div className="p-5 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                Users ({tenant.users.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50">
                    <th className="text-left px-5 py-3 font-medium text-slate-600">User</th>
                    <th className="text-left px-5 py-3 font-medium text-slate-600">Role</th>
                    <th className="text-left px-5 py-3 font-medium text-slate-600">Verified</th>
                    <th className="text-left px-5 py-3 font-medium text-slate-600">Joined</th>
                    <th className="text-right px-5 py-3 font-medium text-slate-600">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tenant.users.map((user) => (
                    <tr key={user.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">{user.name}</p>
                        <p className="text-xs text-slate-500">{user.email}</p>
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-medium ${
                            user.role === "owner"
                              ? "bg-purple-50 text-purple-700"
                              : user.role === "admin"
                                ? "bg-blue-50 text-blue-700"
                                : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {user.role}
                        </span>
                        {user.is_super_admin === 1 && (
                          <span className="ml-1 px-2 py-0.5 bg-amber-50 text-amber-700 rounded text-xs font-medium">
                            super
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        {user.email_verified === 1 ? (
                          <span className="text-emerald-600">Yes</span>
                        ) : (
                          <span className="text-slate-400">No</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-400">
                        {new Date(user.created_at + "Z").toLocaleDateString()}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => handleResetPassword(user.id)}
                            className="px-2.5 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium transition-colors"
                          >
                            Reset PW
                          </button>
                          <button
                            onClick={() => handleForceLogout(user.id)}
                            className="px-2.5 py-1.5 text-xs bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-lg font-medium transition-colors"
                          >
                            Logout
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Temp Password Modal */}
      {tempPassword && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-sm shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900 mb-2">Temporary Password</h3>
            <p className="text-sm text-slate-500 mb-4">
              Copy this password and send it to the user. They will be prompted to change it on next login.
            </p>
            <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 font-mono text-sm text-slate-900 break-all select-all mb-4">
              {tempPassword}
            </div>
            <button
              onClick={() => setTempPassword(null)}
              className="w-full px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl">
            <h3 className="text-lg font-semibold text-red-600 mb-2">Delete Tenant</h3>
            <p className="text-sm text-slate-600 mb-4">
              This will permanently delete <strong>{tenant.name}</strong> and all associated data
              including users, screens, media, and playlists. This action cannot be undone.
            </p>
            <div className="mb-4">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Type <strong>{tenant.name}</strong> to confirm
              </label>
              <input
                type="text"
                value={deleteConfirmName}
                onChange={(e) => setDeleteConfirmName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                placeholder={tenant.name}
              />
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeleteConfirmName("");
                }}
                className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleteConfirmName !== tenant.name || deleting}
                className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium disabled:opacity-50 transition-colors"
              >
                {deleting ? "Deleting..." : "Delete Forever"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

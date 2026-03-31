import type { Route } from "./+types/plans";
import { requireSuperAdmin } from "~/lib/auth";

export async function loader({ request, context }: Route.LoaderArgs) {
  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  if (!jwtSecret) {
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 },
    );
  }

  try {
    await requireSuperAdmin(request, jwtSecret);
  } catch (error) {
    if (error instanceof Response) throw error;
    throw new Response("Forbidden", { status: 403 });
  }

  // TODO: Fetch plan definitions
  return {
    plans: [],
  };
}

export default function PlansManagement({ loaderData }: Route.ComponentProps) {
  const { plans } = loaderData;

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-slate-900">Plans & Tiers</h1>
        <p className="text-slate-500 mt-1">
          Manage subscription plans and pricing
        </p>
      </div>

      <div className="bg-white rounded-xl p-6 border border-slate-200">
        <p className="text-slate-500">Plan management implementation coming in Phase 2.6</p>
        <p className="text-sm text-slate-400 mt-2">
          Found {plans.length} plans
        </p>
      </div>
    </div>
  );
}

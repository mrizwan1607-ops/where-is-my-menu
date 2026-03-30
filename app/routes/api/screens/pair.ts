import type { Route } from "./+types/pair";
import { requireRole } from "~/lib/auth";
import { createScreen } from "~/lib/db";

interface PairRequest {
  code: string;
  screenName?: string;
}

export async function action({ request, context }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  if (!jwtSecret) {
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  let tenantId: string;
  try {
    const { user } = await requireRole(request, jwtSecret, "admin");
    tenantId = user.tenantId;
  } catch (error) {
    if (error instanceof Response) return error;
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as PairRequest;

  if (!body.code?.trim()) {
    return Response.json(
      { error: "Pairing code is required" },
      { status: 400 }
    );
  }

  const code = body.code.trim().toUpperCase();

  // Validate code with PairingDO
  const pairingDoId = context.cloudflare.env.PAIRING.idFromName("global");
  const pairingDo = context.cloudflare.env.PAIRING.get(pairingDoId);

  const validateResponse = await pairingDo.fetch(
    new Request(`http://internal/validate?code=${code}`)
  );
  const validateResult = (await validateResponse.json()) as {
    valid: boolean;
    expired?: boolean;
  };

  if (!validateResult.valid) {
    return Response.json(
      { error: validateResult.expired ? "Code expired" : "Invalid code" },
      { status: 400 }
    );
  }

  // Create screen
  const db = context.cloudflare.env.DB;
  const screenId = crypto.randomUUID();
  const screenName = body.screenName?.trim() || `Screen ${code}`;

  const screen = await createScreen(db, {
    id: screenId,
    tenant_id: tenantId,
    name: screenName,
  });

  // Claim the code with tenantId
  await pairingDo.fetch(
    new Request("http://internal/claim", {
      method: "POST",
      body: JSON.stringify({ code, screenId, tenantId }),
    })
  );

  return Response.json({ screen }, { status: 201 });
}

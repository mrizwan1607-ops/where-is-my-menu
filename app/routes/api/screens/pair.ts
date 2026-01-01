import type { Route } from "./+types/pair";
import { createScreen } from "~/lib/db";

export async function action({ request, context }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const body = (await request.json()) as { code?: string; screenName?: string };

  if (!body.code || typeof body.code !== "string") {
    return Response.json(
      { error: "Pairing code is required" },
      { status: 400 }
    );
  }

  const screenName = body.screenName?.trim() || "Unnamed Screen";

  // Validate and claim the code via Durable Object
  const doId = context.cloudflare.env.PAIRING.idFromName("global");
  const stub = context.cloudflare.env.PAIRING.get(doId);

  try {
    const response = await stub.fetch(
      new Request("http://internal/claim", {
        method: "POST",
        body: JSON.stringify({ code: body.code, screenName }),
      })
    );

    const result = (await response.json()) as {
      success: boolean;
      screenId?: string;
      error?: string;
    };

    if (!result.success) {
      return Response.json(
        { error: result.error || "Invalid or expired code" },
        { status: 400 }
      );
    }

    // Create screen in database
    const db = context.cloudflare.env.DB;
    const screen = await createScreen(db, {
      id: result.screenId!,
      name: screenName,
    });

    return Response.json({ success: true, screen }, { status: 201 });
  } catch (error) {
    console.error("Pairing error:", error);
    return Response.json({ error: "Failed to pair screen" }, { status: 500 });
  }
}

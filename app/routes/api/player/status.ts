import type { Route } from "./+types/status";

export async function loader({ request, context }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");

  if (!code) {
    return Response.json(
      { error: "Pairing code is required" },
      { status: 400 }
    );
  }

  // Check status via Durable Object
  const doId = context.cloudflare.env.PAIRING.idFromName("global");
  const stub = context.cloudflare.env.PAIRING.get(doId);

  try {
    const response = await stub.fetch(
      new Request(`http://internal/status?code=${encodeURIComponent(code)}`, {
        method: "GET",
      })
    );

    const result = (await response.json()) as {
      found: boolean;
      expired?: boolean;
      claimed?: boolean;
      screenId?: string;
      screenName?: string;
      expiresAt?: number;
    };

    return Response.json(result);
  } catch (error) {
    console.error("Failed to check pairing status:", error);
    return Response.json(
      { error: "Failed to check pairing status" },
      { status: 500 }
    );
  }
}

import type { Route } from "./+types/register";

export async function action({ request, context }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  // Generate a pairing code via Durable Object
  const doId = context.cloudflare.env.PAIRING.idFromName("global");
  const stub = context.cloudflare.env.PAIRING.get(doId);

  try {
    const response = await stub.fetch(
      new Request("http://internal/generate", {
        method: "POST",
      })
    );

    const result = (await response.json()) as {
      code: string;
      expiresAt: number;
      ttlSeconds: number;
    };

    return Response.json(result);
  } catch (error) {
    console.error("Failed to generate pairing code:", error);
    return Response.json(
      { error: "Failed to generate pairing code" },
      { status: 500 }
    );
  }
}

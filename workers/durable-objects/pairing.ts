import { DurableObject } from "cloudflare:workers";

interface PairingData {
  code: string;
  createdAt: number;
  expiresAt: number;
}

const CODE_TTL_MS = 15 * 60 * 1000; // 15 minutes

/**
 * PairingDO manages temporary 6-digit pairing codes for screen registration.
 * Each code has a 15-minute TTL and can only be claimed once.
 */
export class PairingDO extends DurableObject<Env> {
  private codes: Map<string, PairingData> = new Map();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);

    // Restore state from storage on startup
    this.ctx.blockConcurrencyWhile(async () => {
      const stored =
        await this.ctx.storage.get<Map<string, PairingData>>("codes");
      if (stored) {
        this.codes = stored;
        this.cleanupExpired();
      }
    });
  }

  private generateCode(): string {
    // Generate 6-digit alphanumeric code (uppercase letters and numbers, no ambiguous chars)
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  private cleanupExpired(): void {
    const now = Date.now();
    for (const [code, data] of this.codes) {
      if (data.expiresAt < now) {
        this.codes.delete(code);
      }
    }
  }

  private async persistCodes(): Promise<void> {
    await this.ctx.storage.put("codes", this.codes);
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "POST" && path === "/generate") {
      return this.handleGenerate();
    }

    if (request.method === "GET" && path === "/validate") {
      const code = url.searchParams.get("code");
      if (!code) {
        return Response.json(
          { valid: false, error: "Code required" },
          { status: 400 }
        );
      }
      return this.handleValidate(code);
    }

    if (request.method === "POST" && path === "/claim") {
      const body = (await request.json()) as {
        code: string;
        screenName: string;
      };
      return this.handleClaim(body.code, body.screenName);
    }

    if (request.method === "GET" && path === "/status") {
      const code = url.searchParams.get("code");
      if (!code) {
        return Response.json({ error: "Code required" }, { status: 400 });
      }
      return this.handleStatus(code);
    }

    return Response.json({ error: "Not found" }, { status: 404 });
  }

  private async handleGenerate(): Promise<Response> {
    this.cleanupExpired();

    let code: string;
    let attempts = 0;
    const maxAttempts = 10;

    // Generate unique code
    do {
      code = this.generateCode();
      attempts++;
    } while (this.codes.has(code) && attempts < maxAttempts);

    if (attempts >= maxAttempts) {
      return Response.json(
        { error: "Could not generate unique code" },
        { status: 500 }
      );
    }

    const now = Date.now();
    const pairingData: PairingData = {
      code,
      createdAt: now,
      expiresAt: now + CODE_TTL_MS,
    };

    this.codes.set(code, pairingData);
    await this.persistCodes();

    return Response.json({
      code,
      expiresAt: pairingData.expiresAt,
      ttlSeconds: CODE_TTL_MS / 1000,
    });
  }

  private handleValidate(code: string): Response {
    this.cleanupExpired();

    const data = this.codes.get(code.toUpperCase());
    if (!data) {
      return Response.json({ valid: false });
    }

    return Response.json({
      valid: true,
      expiresAt: data.expiresAt,
    });
  }

  private async handleClaim(
    code: string,
    screenName: string
  ): Promise<Response> {
    this.cleanupExpired();

    const upperCode = code.toUpperCase();
    const data = this.codes.get(upperCode);

    if (!data) {
      return Response.json(
        { success: false, error: "Invalid or expired code" },
        { status: 400 }
      );
    }

    // Generate screen ID
    const screenId = crypto.randomUUID();

    // Store screenId with the code so the player can retrieve it
    const claimedData = {
      ...data,
      claimed: true,
      screenId,
      screenName,
    };
    this.codes.set(
      upperCode,
      claimedData as PairingData & {
        claimed: boolean;
        screenId: string;
        screenName: string;
      }
    );
    await this.persistCodes();

    return Response.json({ success: true, screenId, screenName });
  }

  private handleStatus(code: string): Response {
    this.cleanupExpired();

    const data = this.codes.get(code.toUpperCase()) as
      | (PairingData & {
          claimed?: boolean;
          screenId?: string;
          screenName?: string;
        })
      | undefined;

    if (!data) {
      return Response.json({ found: false, expired: true });
    }

    if (data.claimed && data.screenId) {
      return Response.json({
        found: true,
        claimed: true,
        screenId: data.screenId,
        screenName: data.screenName,
      });
    }

    return Response.json({
      found: true,
      claimed: false,
      expiresAt: data.expiresAt,
    });
  }
}

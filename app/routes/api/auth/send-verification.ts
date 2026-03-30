import type { Route } from "./+types/send-verification";
import { requireAuth, generateVerificationToken, hashToken, getTokenExpiry } from "~/lib/auth";
import { sendVerificationReminder } from "~/lib/email";
import type { User } from "~/types";

export async function action({ request, context }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  if (!jwtSecret) {
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  // Require authentication
  const authContext = await requireAuth(request, jwtSecret);
  const db = context.cloudflare.env.DB;

  // Get user from database
  const user = await db
    .prepare("SELECT * FROM users WHERE id = ?")
    .bind(authContext.user.id)
    .first<User>();

  if (!user) {
    return Response.json({ error: "User not found" }, { status: 404 });
  }

  // Check if already verified
  if (user.email_verified === 1) {
    return Response.json(
      { error: "Email already verified" },
      { status: 400 }
    );
  }

  // Generate new verification token
  const token = generateVerificationToken();
  const tokenHash = await hashToken(token);
  const expiresAt = getTokenExpiry();

  // Store token hash in database
  await db
    .prepare(
      "UPDATE users SET verification_token_hash = ?, verification_token_expires_at = ? WHERE id = ?"
    )
    .bind(tokenHash, expiresAt, user.id)
    .run();

  // Get request URL to construct verification link
  const url = new URL(request.url);
  const verificationUrl = `${url.protocol}//${url.host}/api/auth/verify?token=${token}`;

  // Send verification email
  await sendVerificationReminder(user.email, user.name, verificationUrl);

  return Response.json({
    message: "Verification email sent",
  });
}

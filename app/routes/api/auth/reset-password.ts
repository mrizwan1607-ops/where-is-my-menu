import type { Route } from "./+types/reset-password";
import { hashToken, hashPassword } from "~/lib/auth";
import type { User } from "~/types";

interface ResetPasswordRequest {
  token: string;
  newPassword: string;
}

export async function action({ request, context }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const db = context.cloudflare.env.DB;

  const body = (await request.json()) as ResetPasswordRequest;
  const { token, newPassword } = body;

  // Validation
  if (!token || !newPassword) {
    return Response.json(
      { error: "Token and new password are required" },
      { status: 400 }
    );
  }

  if (newPassword.length < 8) {
    return Response.json(
      { error: "Password must be at least 8 characters long" },
      { status: 400 }
    );
  }

  // Hash the token to look up in database
  const tokenHash = await hashToken(token);

  // Find user with matching token
  const user = await db
    .prepare("SELECT * FROM users WHERE reset_token_hash = ?")
    .bind(tokenHash)
    .first<User>();

  if (!user) {
    return Response.json(
      { error: "Invalid or expired reset token" },
      { status: 400 }
    );
  }

  // Check if token is expired (1 hour expiry)
  if (!user.reset_token_expires_at) {
    return Response.json(
      { error: "Invalid or expired reset token" },
      { status: 400 }
    );
  }

  const expiryTime = new Date(user.reset_token_expires_at);
  const now = new Date();

  if (now > expiryTime) {
    return Response.json(
      { error: "Reset token has expired. Please request a new one." },
      { status: 400 }
    );
  }

  // Hash new password
  const newPasswordHash = await hashPassword(newPassword);

  // Update password and clear reset token
  await db
    .prepare(
      "UPDATE users SET password_hash = ?, reset_token_hash = NULL, reset_token_expires_at = NULL WHERE id = ?"
    )
    .bind(newPasswordHash, user.id)
    .run();

  return Response.json({
    message: "Password has been reset successfully. You can now log in with your new password.",
  });
}

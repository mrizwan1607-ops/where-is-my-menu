import type { Route } from "./+types/forgot-password";
import { generateResetToken, hashToken, getResetTokenExpiry } from "~/lib/auth";
import { sendPasswordResetEmail } from "~/lib/email";
import { checkRateLimit, getRateLimitKey, recordRateLimitHit } from "~/lib/rate-limit";
import type { User } from "~/types";

interface ForgotPasswordRequest {
  email: string;
}

export async function action({ request, context }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const db = context.cloudflare.env.DB;

  // Rate limiting: 3 requests per hour per email
  const body = (await request.json()) as ForgotPasswordRequest;
  const { email } = body;

  if (!email) {
    return Response.json(
      { error: "Email is required" },
      { status: 400 }
    );
  }

  const normalizedEmail = email.toLowerCase();
  
  // Use email as rate limit key for password reset
  const rateLimitKey = `email:${normalizedEmail}`;
  const rateLimit = await checkRateLimit(db, rateLimitKey, "forgot-password", {
    maxAttempts: 3,
    windowMinutes: 60,
  });

  if (!rateLimit.allowed) {
    return Response.json(
      { error: "Too many password reset requests. Please try again later." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      }
    );
  }

  // Record the attempt
  await recordRateLimitHit(db, rateLimitKey, "forgot-password");

  // Find user by email
  const user = await db
    .prepare("SELECT * FROM users WHERE email = ?")
    .bind(normalizedEmail)
    .first<User>();

  // Always return success even if user doesn't exist (security best practice)
  // This prevents email enumeration attacks
  if (!user) {
    return Response.json({
      message: "If an account with that email exists, a password reset link has been sent.",
    });
  }

  // Generate reset token
  const resetToken = generateResetToken();
  const resetTokenHash = await hashToken(resetToken);
  const resetTokenExpiresAt = getResetTokenExpiry();

  // Store hashed token in database
  await db
    .prepare(
      "UPDATE users SET reset_token_hash = ?, reset_token_expires_at = ? WHERE id = ?"
    )
    .bind(resetTokenHash, resetTokenExpiresAt, user.id)
    .run();

  // Send reset email
  const resetUrl = `${new URL(request.url).origin}/reset-password?token=${resetToken}`;
  
  try {
    await sendPasswordResetEmail(user.email, user.name, resetUrl);
  } catch (error) {
    console.error("Failed to send password reset email:", error);
    // Don't reveal email sending failure to user
  }

  return Response.json({
    message: "If an account with that email exists, a password reset link has been sent.",
  });
}

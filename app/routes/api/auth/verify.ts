import type { Route } from "./+types/verify";
import { hashToken } from "~/lib/auth";
import type { User } from "~/types";

export async function loader({ request, context }: Route.LoaderArgs) {
  const db = context.cloudflare.env.DB;
  const url = new URL(request.url);
  const token = url.searchParams.get("token");

  if (!token) {
    return new Response(
      `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verification Error</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #f1f5f9; }
    .card { background: white; padding: 32px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); max-width: 400px; text-align: center; }
    h1 { color: #dc2626; margin: 0 0 16px 0; font-size: 24px; }
    p { color: #64748b; margin: 0; line-height: 1.6; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Invalid Link</h1>
    <p>This verification link is invalid. Please check your email for the correct link.</p>
  </div>
</body>
</html>`,
      {
        status: 400,
        headers: { "Content-Type": "text/html" },
      }
    );
  }

  // Hash the token to compare with stored hash
  const tokenHash = await hashToken(token);

  // Find user with this token hash
  const user = await db
    .prepare(
      "SELECT * FROM users WHERE verification_token_hash = ? AND verification_token_expires_at > datetime('now')"
    )
    .bind(tokenHash)
    .first<User>();

  if (!user) {
    return new Response(
      `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verification Error</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #f1f5f9; }
    .card { background: white; padding: 32px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); max-width: 400px; text-align: center; }
    h1 { color: #dc2626; margin: 0 0 16px 0; font-size: 24px; }
    p { color: #64748b; margin: 0 0 16px 0; line-height: 1.6; }
    a { display: inline-block; background: #0f172a; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500; }
    a:hover { background: #1e293b; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Link Expired</h1>
    <p>This verification link has expired or is invalid.</p>
    <a href="/login">Go to Login</a>
  </div>
</body>
</html>`,
      {
        status: 400,
        headers: { "Content-Type": "text/html" },
      }
    );
  }

  // Verify the email
  await db
    .prepare(
      "UPDATE users SET email_verified = 1, verification_token_hash = NULL, verification_token_expires_at = NULL WHERE id = ?"
    )
    .bind(user.id)
    .run();

  // Return success page
  return new Response(
    `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Email Verified</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #f1f5f9; }
    .card { background: white; padding: 32px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); max-width: 400px; text-align: center; }
    .icon { width: 64px; height: 64px; margin: 0 auto 16px; background: #10b981; border-radius: 50%; display: flex; align-items: center; justify-content: center; }
    .icon svg { width: 32px; height: 32px; color: white; }
    h1 { color: #0f172a; margin: 0 0 16px 0; font-size: 24px; }
    p { color: #64748b; margin: 0 0 24px 0; line-height: 1.6; }
    a { display: inline-block; background: #0f172a; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500; }
    a:hover { background: #1e293b; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
      </svg>
    </div>
    <h1>Email Verified!</h1>
    <p>Your email has been successfully verified. You can now access all features of Fresh Wall.</p>
    <a href="/cms">Go to Dashboard</a>
  </div>
</body>
</html>`,
    {
      status: 200,
      headers: { "Content-Type": "text/html" },
    }
  );
}

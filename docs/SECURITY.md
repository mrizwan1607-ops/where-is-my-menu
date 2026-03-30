# Security Configuration

## JWT Secret Management

### Overview

Fresh Wall uses JWT (JSON Web Tokens) for authentication. The JWT secret is a critical security component that must be protected and managed properly.

### Production Configuration

#### Initial Setup

Set the JWT secret using the Wrangler CLI:

```bash
wrangler secret put JWT_SECRET
```

You'll be prompted to enter the secret value. Use a strong random string (minimum 32 bytes recommended).

**Generate a secure secret:**

```bash
# Using Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Using OpenSSL
openssl rand -hex 32
```

#### How It Works

- Secrets are stored encrypted by Cloudflare
- Available at runtime via `env.JWT_SECRET`
- Never exposed in version control or logs
- Separate from environment variables in `wrangler.json`

### Local Development

1. Copy the example file:
   ```bash
   cp .dev.vars.example .dev.vars
   ```

2. Edit `.dev.vars` and set your development secret:
   ```
   JWT_SECRET=your-dev-secret-here
   ```

3. The `.dev.vars` file is gitignored and will be loaded automatically in development

**Note:** Use a different secret for development than production.

### Secret Rotation Procedure

Rotating the JWT secret is a zero-downtime operation:

#### Step 1: Deploy New Secret

```bash
wrangler secret put JWT_SECRET
```

Enter your new secret value when prompted.

#### Step 2: Wait for Natural Expiration

- All JWTs expire after 24 hours (`JWT_EXPIRY_HOURS` constant in `app/lib/auth.ts`)
- During this period, tokens signed with the old secret remain valid
- Users continue to work without interruption
- No code changes required
- No redeployment needed

#### Step 3: Complete

After 24 hours, all old tokens will have expired naturally. The rotation is complete.

### Why This Approach?

**Benefits:**
- ✅ Zero downtime during rotation
- ✅ No code changes required
- ✅ No redeployment needed
- ✅ Users remain logged in during rotation
- ✅ Simple operational procedure

**How it works:**
- Only one secret is active at a time
- Old tokens expire naturally within 24 hours
- New logins immediately use the new secret
- No need for dual-secret validation

### Security Best Practices

1. **Never commit secrets to git**
   - `.dev.vars` is gitignored
   - `wrangler.json` contains no secrets
   - Use `wrangler secret put` for production

2. **Use strong random values**
   - Minimum 32 bytes (256 bits)
   - Use cryptographically secure random generation
   - Different secrets for dev/staging/prod

3. **Rotate periodically**
   - Recommended: Every 90 days
   - Or immediately if compromised
   - Follow the rotation procedure above

4. **Monitor token usage**
   - Cloudflare Workers provides observability
   - Watch for unusual authentication patterns
   - Alert on failed authentication spikes

### Verification

After setting up or rotating secrets, verify the configuration:

```bash
# List secrets (shows names only, not values)
wrangler secret list

# Test authentication locally
npm run dev

# Test production deployment
curl https://your-worker.workers.dev/api/auth/me \
  -H "Cookie: auth_token=YOUR_TOKEN"
```

### Troubleshooting

**Issue:** "JWT_SECRET is undefined"
- **Local:** Ensure `.dev.vars` exists with `JWT_SECRET=...`
- **Production:** Run `wrangler secret put JWT_SECRET`

**Issue:** All users logged out unexpectedly
- Likely cause: Secret was changed
- Expected behavior: Tokens expire within 24 hours
- Solution: Users can log in again immediately

**Issue:** Want to force immediate logout of all users
- Change the JWT_SECRET
- All existing tokens become invalid immediately
- Users must log in again with the new secret

### Related Files

- `app/lib/auth.ts` - JWT signing and verification logic
- `wrangler.json` - Worker configuration (no secrets)
- `.dev.vars.example` - Template for local development
- `worker-configuration.d.ts` - TypeScript bindings for env.JWT_SECRET

### Additional Resources

- [Cloudflare Workers Secrets Documentation](https://developers.cloudflare.com/workers/configuration/secrets/)
- [Wrangler Secret Commands](https://developers.cloudflare.com/workers/wrangler/commands/#secret)
- [JWT Best Practices](https://tools.ietf.org/html/rfc8725)

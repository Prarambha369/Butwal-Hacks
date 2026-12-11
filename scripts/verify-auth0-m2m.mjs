#!/usr/bin/env node

/**
 * Auth0 M2M CI Verification Script
 *
 * Verifies that the Auth0 Machine-to-Machine (M2M) application can obtain a
 * Management API access token, and that the token carries the scopes the app
 * needs and nothing else.
 *
 * It makes no Management API call. The granted scopes are read from the
 * token's own `scope` claim, so this check needs no scope of its own. It used
 * to list `/api/v2/clients`, which needs `read:clients` and, on a grant that
 * also holds `read:client_keys`, returns every application's client secret.
 *
 * Usage:
 *   node scripts/verify-auth0-m2m.mjs
 *
 * Environment variables required:
 *   AUTH0_M2M_CLIENT_ID     — Client ID of the M2M app
 *   AUTH0_M2M_CLIENT_SECRET — Client Secret of the M2M app
 *   AUTH0_DOMAIN            — Auth0 tenant domain (e.g., auth.butwalhacks.com)
 *
 * Environment variables optional:
 *   AUTH0_MANAGEMENT_API_AUDIENCE — Management API audience (the tenant's real
 *     API identifier, e.g. https://butwal.jp.auth0.com/api/v2/). Defaults to
 *     https://<AUTH0_DOMAIN>/api/v2/ when unset.
 *   AUTH0_M2M_STRICT_SCOPES — "true" turns a scope outside ALLOWED_SCOPES from
 *     a warning into a failure.
 *
 * Exit codes:
 *   0 — All checks passed
 *   1 — Missing environment variables
 *   2 — Token request failed
 *   3 — Token verification failed (wrong audience, missing or excess scopes)
 */

const REQUIRED_ENV_VARS = ["AUTH0_M2M_CLIENT_ID", "AUTH0_M2M_CLIENT_SECRET", "AUTH0_DOMAIN"];

/**
 * Every Management API call in the codebase (all in
 * my-app/src/lib/auth0-management.ts) and the scope it needs:
 *
 *   GET    /api/v2/users/{id}                                 read:users
 *   POST   /api/v2/users/{id}/identities                      update:users
 *   DELETE /api/v2/users/{id}/identities/{provider}/{user_id} update:users
 *   POST   /api/v2/jobs/verification-email                    update:users
 *
 * CI only ever reaches the first one (the UI audit loads the signed-in profile
 * page, which reads linked identities), so a CI-only client needs `read:users`
 * alone. Adding a call above means adding its scope here and to the grant.
 */
const REQUIRED_SCOPES = ["read:users"];
const ALLOWED_SCOPES = ["read:users", "update:users"];

/**
 * Validates that all required Auth0 environment variables are configured.
 */
function checkEnv() {
  const missing = REQUIRED_ENV_VARS.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    console.error(`❌ Missing required environment variables: ${missing.join(", ")}`);
    console.error("");
    console.error("To set them up in your local environment:");
    console.error("  export AUTH0_M2M_CLIENT_ID=<your-m2m-client-id>");
    console.error("  export AUTH0_M2M_CLIENT_SECRET=<your-m2m-client-secret>");
    console.error("  export AUTH0_DOMAIN=auth.butwalhacks.com");
    console.error("");
    console.error("In GitHub Actions, add these as repository secrets:");
    console.error("  https://github.com/Prarambha369/Butwal-Hacks/settings/secrets/actions");
    process.exit(1);
  }
}

function resolveAudience() {
  return process.env.AUTH0_MANAGEMENT_API_AUDIENCE ?? `https://${process.env.AUTH0_DOMAIN}/api/v2/`;
}

async function getManagementToken() {
  const { AUTH0_M2M_CLIENT_ID, AUTH0_M2M_CLIENT_SECRET } = process.env;
  const audience = resolveAudience();
  // Token must be requested from the tenant domain (not the custom domain) so the
  // JWT `iss` matches what the Management API expects (custom-domain tokens get
  // rejected with 401 "Bad issuer").
  const mgmtBase = new URL(audience).origin;

  console.log(`🔑 Requesting Management API token from ${mgmtBase}...`);

  const response = await fetch(`${mgmtBase}/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_id: AUTH0_M2M_CLIENT_ID,
      client_secret: AUTH0_M2M_CLIENT_SECRET,
      audience,
      grant_type: "client_credentials",
    }),
  });

  if (!response.ok) {
    // Auth0's error body is `{ error, error_description }` and carries no
    // credential, but print only those two fields rather than the raw body.
    const body = await response.json().catch(() => ({}));
    console.error(
      `❌ Token request failed (HTTP ${response.status}): ${body.error ?? "unknown"} — ${body.error_description ?? "no description"}`
    );
    process.exit(2);
  }

  const data = await response.json();

  if (!data.access_token) {
    // Never print the response itself: it is where the token would be.
    console.error("❌ Token response missing access_token");
    process.exit(2);
  }

  console.log(`✅ Management API token obtained (${data.token_type}, expires in ${data.expires_in}s)`);
  return data.access_token;
}

/**
 * Decode a JWT payload without verifying the signature. The token came
 * straight from Auth0 over TLS a moment ago, and nothing here is an
 * authorization decision: the claims are only inspected and reported.
 */
function decodeClaims(token) {
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

function verifyToken(token) {
  console.log("🔍 Checking the token's audience and scopes...");

  const claims = decodeClaims(token);
  if (!claims) {
    console.error("❌ Access token is not a decodable JWT");
    process.exit(3);
  }

  const audience = resolveAudience();
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.includes(audience)) {
    console.error("❌ Token audience does not match the configured Management API audience");
    process.exit(3);
  }
  console.log("✅ Token audience matches the Management API");

  const granted = typeof claims.scope === "string" ? claims.scope.split(" ").filter(Boolean) : [];

  const missing = REQUIRED_SCOPES.filter((scope) => !granted.includes(scope));
  if (missing.length > 0) {
    console.error(`❌ Grant is missing required scope(s): ${missing.join(", ")}`);
    console.error("   Add them under Applications → APIs → Auth0 Management API → Machine To Machine Applications.");
    process.exit(3);
  }
  console.log(`✅ Required scope(s) granted: ${REQUIRED_SCOPES.join(", ")}`);

  const excess = granted.filter((scope) => !ALLOWED_SCOPES.includes(scope));
  if (excess.length === 0) {
    console.log(`✅ Least privilege holds: ${granted.length} scope(s) granted, none outside the allow list`);
    return;
  }

  // The count is enough to act on, and this log is public: the full list is
  // in the Auth0 dashboard, and there is no reason to publish it here.
  const message =
    `Auth0 M2M grant carries ${excess.length} scope(s) beyond the ${ALLOWED_SCOPES.length} the app uses ` +
    `(${ALLOWED_SCOPES.join(", ")}). Remove the rest in the Auth0 dashboard.`;

  if (process.env.AUTH0_M2M_STRICT_SCOPES === "true") {
    console.error(`❌ ${message}`);
    process.exit(3);
  }

  // `::warning::` surfaces as an annotation on the workflow run.
  console.warn(`::warning title=Auth0 M2M grant is over-privileged::${message}`);
}

async function main() {
  console.log("═══════════════════════════════════════════");
  console.log("  Auth0 M2M CI Verification");
  console.log("═══════════════════════════════════════════\n");

  checkEnv();
  const token = await getManagementToken();
  verifyToken(token);

  console.log("\n✅ All M2M checks passed!");
  console.log("═══════════════════════════════════════════\n");
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Unexpected error:", err instanceof Error ? err.message : "unknown error");
  process.exit(1);
});

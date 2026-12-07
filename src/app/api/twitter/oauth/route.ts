import { NextRequest } from "next/server";
import { requireTrustedRequest } from "@/lib/security";
import { getBearerToken, getPrivyServerClient } from "@/lib/privy-server";
import { saveTwitterOAuthTokensForUser } from "@/lib/twitter";

export async function POST(req: NextRequest) {
  const denied = requireTrustedRequest(req, {
    bucket: "twitter-oauth-post",
    limit: 60,
    windowMs: 60_000,
    allowBearerAuthorization: true,
  });
  if (denied) return denied;

  const token = getBearerToken(req.headers.get("authorization"));
  if (!token) return Response.json({ error: "Sign in to continue" }, { status: 401 });
  let user;
  try {
    const client = getPrivyServerClient();
    try {
      user = await client.users().get({ id_token: token });
    } catch {
      const verified = await client.utils().auth().verifyAccessToken(token);
      user = await client.users()._get(verified.user_id);
    }
  } catch {
    return Response.json({ error: "Your session expired" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const tokens =
    body && typeof body === "object" && body.tokens && typeof body.tokens === "object"
      ? body.tokens
      : null;

  if (!tokens) {
    return Response.json({ error: "Missing tokens" }, { status: 400 });
  }

  await saveTwitterOAuthTokensForUser({
    userId: user.id,
    user,
    tokens: tokens as {
      provider: string;
      accessToken: string;
      accessTokenExpiresInSeconds?: number;
      refreshToken?: string;
      refreshTokenExpiresInSeconds?: number;
      scopes?: string[];
    },
  });

  return Response.json({ success: true });
}

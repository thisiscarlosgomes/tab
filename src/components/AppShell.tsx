"use client";
import { useEffect, useState } from "react";
import { useIdentityToken, useOAuthTokens, usePrivy, useToken } from "@privy-io/react-auth";

/** Persists X permission grants for room invitations. No wallet or legacy sync effects. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { ready, authenticated, user } = usePrivy();
  const { identityToken } = useIdentityToken();
  const { getAccessToken } = useToken();
  const [pendingTwitterOAuthTokens, setPendingTwitterOAuthTokens] = useState<{
    provider: string;
    accessToken: string;
    accessTokenExpiresInSeconds?: number;
    refreshToken?: string;
    refreshTokenExpiresInSeconds?: number;
    scopes?: string[];
  } | null>(null);

  useOAuthTokens({
    onOAuthTokenGrant: async ({ oAuthTokens }) => {
      if (oAuthTokens.provider !== "twitter") return;
      setPendingTwitterOAuthTokens({
        provider: oAuthTokens.provider,
        accessToken: oAuthTokens.accessToken,
        accessTokenExpiresInSeconds: oAuthTokens.accessTokenExpiresInSeconds,
        refreshToken: oAuthTokens.refreshToken,
        refreshTokenExpiresInSeconds: oAuthTokens.refreshTokenExpiresInSeconds,
        scopes: Array.isArray(oAuthTokens.scopes) ? oAuthTokens.scopes : [],
      });
    },
  });

  useEffect(() => {
    if (!pendingTwitterOAuthTokens) return;
    if (!ready || !authenticated || !user?.id) return;

    let cancelled = false;
    const persistTwitterOAuthTokens = async () => {
      const token = identityToken ?? (await getAccessToken().catch(() => null));
      if (!token || cancelled) return;

      try {
        const res = await fetch("/api/twitter/oauth", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            tokens: pendingTwitterOAuthTokens,
          }),
        });

        if (!res.ok || cancelled) return;
        setPendingTwitterOAuthTokens(null);
      } catch {
        // best-effort token persistence for Twitter graph sync
      }
    };

    void persistTwitterOAuthTokens();
    return () => {
      cancelled = true;
    };
  }, [
    pendingTwitterOAuthTokens,
    ready,
    authenticated,
    user?.id,
    identityToken,
    getAccessToken,
  ]);

  return <>{children}</>;
}

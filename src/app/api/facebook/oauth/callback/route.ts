import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAppUrl } from "@/lib/env";
import { exchangeCodeForToken, exchangeForLongLivedToken } from "@/lib/facebook/graph";
import { upsertFacebookConnection } from "@/lib/facebook/accounts";

export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error_description") ?? url.searchParams.get("error");
  const appUrl = getAppUrl();

  if (oauthError) {
    return NextResponse.redirect(`${appUrl}/accounts?error=${encodeURIComponent(oauthError)}`);
  }
  if (!code || !state) {
    return NextResponse.redirect(`${appUrl}/accounts?error=Missing%20OAuth%20response`);
  }

  const admin = createAdminClient();
  const { data: stored } = await admin
    .from("oauth_states")
    .select("id, user_id, expires_at")
    .eq("state", state)
    .maybeSingle();

  if (!stored || new Date(stored.expires_at) < new Date()) {
    return NextResponse.redirect(`${appUrl}/accounts?error=Invalid%20or%20expired%20OAuth%20state`);
  }

  await admin.from("oauth_states").delete().eq("id", stored.id);

  try {
    const redirectUri = `${appUrl}/api/facebook/oauth/callback`;
    const shortLived = await exchangeCodeForToken(code, redirectUri);
    const longLived = await exchangeForLongLivedToken(shortLived.access_token);
    await upsertFacebookConnection({
      userId: stored.user_id,
      accessToken: longLived.access_token,
      expiresIn: longLived.expires_in,
      tokenType: longLived.token_type,
    });
    return NextResponse.redirect(`${appUrl}/accounts?connected=1`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Facebook connection failed";
    return NextResponse.redirect(`${appUrl}/accounts?error=${encodeURIComponent(message)}`);
  }
}

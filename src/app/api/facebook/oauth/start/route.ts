import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAppUrl, isMetaConfigured } from "@/lib/env";
import { getFacebookOAuthUrl } from "@/lib/facebook/graph";

export async function GET() {
  if (!isMetaConfigured()) {
    return NextResponse.json(
      { error: "Meta app credentials are not configured." },
      { status: 400 },
    );
  }

  const { userId } = await requireUser();
  const admin = createAdminClient();
  const state = randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  const { error } = await admin.from("oauth_states").insert({
    user_id: userId,
    state,
    expires_at: expiresAt,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const redirectUri = `${getAppUrl()}/api/facebook/oauth/callback`;
  return NextResponse.redirect(getFacebookOAuthUrl(state, redirectUri));
}

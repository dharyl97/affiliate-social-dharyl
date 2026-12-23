import { createAdminClient } from "@/lib/supabase/admin";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import {
  debugToken,
  exchangeForLongLivedToken,
  getFacebookProfile,
  getManagedPages,
} from "@/lib/facebook/graph";

export async function upsertFacebookConnection(params: {
  userId: string;
  accessToken: string;
  expiresIn?: number;
  tokenType?: string;
}) {
  const admin = createAdminClient();
  const profile = await getFacebookProfile(params.accessToken);
  const debug = await debugToken(params.accessToken);
  const expiresAt = debug.data.expires_at
    ? new Date(debug.data.expires_at * 1000).toISOString()
    : params.expiresIn
      ? new Date(Date.now() + params.expiresIn * 1000).toISOString()
      : null;

  const { data: account, error } = await admin
    .from("facebook_accounts")
    .upsert(
      {
        user_id: params.userId,
        facebook_user_id: profile.id,
        name: profile.name,
        email: profile.email ?? null,
        picture_url: profile.picture?.data?.url ?? null,
        token_expires_at: expiresAt,
        token_type: params.tokenType ?? "bearer",
        scopes: debug.data.scopes ?? [],
        status: debug.data.is_valid ? "connected" : "expired",
        last_synced_at: new Date().toISOString(),
        last_error: null,
      },
      { onConflict: "user_id,facebook_user_id" },
    )
    .select("id")
    .single();

  if (error || !account) {
    throw new Error(error?.message ?? "Unable to save Facebook account");
  }

  const { error: credentialError } = await admin.from("facebook_credentials").upsert(
    {
      user_id: params.userId,
      facebook_account_id: account.id,
      user_access_token_encrypted: encryptSecret(params.accessToken),
    },
    { onConflict: "facebook_account_id" },
  );

  if (credentialError) {
    throw new Error(credentialError.message);
  }

  await syncPagesForAccount(params.userId, account.id, params.accessToken);
  return account.id;
}

export async function syncPagesForAccount(
  userId: string,
  accountId: string,
  userAccessToken?: string,
) {
  const admin = createAdminClient();
  let token = userAccessToken;

  if (!token) {
    const { data: credentials, error } = await admin
      .from("facebook_credentials")
      .select("user_access_token_encrypted")
      .eq("facebook_account_id", accountId)
      .eq("user_id", userId)
      .single();
    if (error || !credentials) {
      throw new Error("Facebook credentials were not found");
    }
    token = decryptSecret(credentials.user_access_token_encrypted);
  }

  const pages = await getManagedPages(token);
  const now = new Date().toISOString();

  for (const page of pages.data) {
    const { data: saved, error } = await admin
      .from("facebook_pages")
      .upsert(
        {
          user_id: userId,
          facebook_account_id: accountId,
          page_id: page.id,
          name: page.name,
          picture_url: page.picture?.data?.url ?? null,
          category: page.category ?? null,
          tasks: page.tasks ?? [],
          can_create_content: (page.tasks ?? []).includes("CREATE_CONTENT"),
          connection_status: "connected",
          last_synced_at: now,
        },
        { onConflict: "user_id,page_id" },
      )
      .select("id")
      .single();

    if (error || !saved) {
      throw new Error(error?.message ?? "Unable to save Facebook Page");
    }

    const { error: pageCredentialError } = await admin.from("facebook_page_credentials").upsert(
      {
        user_id: userId,
        facebook_page_id: saved.id,
        page_access_token_encrypted: encryptSecret(page.access_token),
      },
      { onConflict: "facebook_page_id" },
    );

    if (pageCredentialError) {
      throw new Error(pageCredentialError.message);
    }
  }

  await admin
    .from("facebook_accounts")
    .update({ last_synced_at: now, status: "connected", last_error: null })
    .eq("id", accountId)
    .eq("user_id", userId);

  return pages.data.length;
}

export async function refreshFacebookAccount(userId: string, accountId: string) {
  const admin = createAdminClient();
  const { data: credentials, error } = await admin
    .from("facebook_credentials")
    .select("user_access_token_encrypted")
    .eq("facebook_account_id", accountId)
    .eq("user_id", userId)
    .single();

  if (error || !credentials) {
    throw new Error("Facebook credentials were not found");
  }

  const currentToken = decryptSecret(credentials.user_access_token_encrypted);
  const debug = await debugToken(currentToken);

  if (!debug.data.is_valid) {
    await admin
      .from("facebook_accounts")
      .update({ status: "expired", last_error: "Access token is no longer valid" })
      .eq("id", accountId)
      .eq("user_id", userId);
    throw new Error("This Facebook token has expired. Reconnect the account.");
  }

  const exchanged = await exchangeForLongLivedToken(currentToken);
  await upsertFacebookConnection({
    userId,
    accessToken: exchanged.access_token,
    expiresIn: exchanged.expires_in,
    tokenType: exchanged.token_type,
  });
}

export async function disconnectFacebookAccount(userId: string, accountId: string) {
  const admin = createAdminClient();
  await admin.from("facebook_credentials").delete().eq("facebook_account_id", accountId).eq("user_id", userId);

  const { data: pages } = await admin
    .from("facebook_pages")
    .select("id")
    .eq("facebook_account_id", accountId)
    .eq("user_id", userId);

  const pageIds = (pages ?? []).map((page) => page.id);
  if (pageIds.length > 0) {
    await admin.from("facebook_page_credentials").delete().in("facebook_page_id", pageIds);
  }

  await admin
    .from("facebook_pages")
    .update({ connection_status: "disconnected", is_enabled: false })
    .eq("facebook_account_id", accountId)
    .eq("user_id", userId);

  await admin
    .from("facebook_accounts")
    .update({ status: "disconnected", last_error: null })
    .eq("id", accountId)
    .eq("user_id", userId);
}

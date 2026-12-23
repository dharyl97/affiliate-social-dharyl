import { getMetaConfig } from "@/lib/env";

type GraphError = {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
  };
};

export class FacebookGraphError extends Error {
  status: number;
  code?: number;
  temporary: boolean;

  constructor(message: string, status: number, code?: number) {
    super(message);
    this.status = status;
    this.code = code;
    this.temporary = status >= 500 || status === 429 || code === 1 || code === 2 || code === 4;
  }
}

function graphUrl(path: string, params?: Record<string, string>) {
  const { graphVersion } = getMetaConfig();
  const url = new URL(`https://graph.facebook.com/${graphVersion}/${path.replace(/^\//, "")}`);
  if (params) {
    Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  }
  return url;
}

async function parseGraph<T>(response: Response): Promise<T> {
  const json = (await response.json()) as T & GraphError;
  if (!response.ok || json.error) {
    throw new FacebookGraphError(
      json.error?.message ?? `Graph API request failed (${response.status})`,
      response.status,
      json.error?.code,
    );
  }
  return json;
}

export function getFacebookOAuthUrl(state: string, redirectUri: string) {
  const { appId, configId, graphVersion } = getMetaConfig();
  const url = new URL(`https://www.facebook.com/${graphVersion}/dialog/oauth`);
  url.searchParams.set("client_id", appId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("config_id", configId);
  return url.toString();
}

export async function exchangeCodeForToken(code: string, redirectUri: string) {
  const { appId, appSecret } = getMetaConfig();
  const response = await fetch(
    graphUrl("oauth/access_token", {
      client_id: appId,
      client_secret: appSecret,
      redirect_uri: redirectUri,
      code,
    }),
  );
  return parseGraph<{ access_token: string; token_type?: string; expires_in?: number }>(response);
}

export async function exchangeForLongLivedToken(shortLivedToken: string) {
  const { appId, appSecret } = getMetaConfig();
  const response = await fetch(
    graphUrl("oauth/access_token", {
      grant_type: "fb_exchange_token",
      client_id: appId,
      client_secret: appSecret,
      fb_exchange_token: shortLivedToken,
    }),
  );
  return parseGraph<{ access_token: string; token_type?: string; expires_in?: number }>(response);
}

export async function debugToken(inputToken: string) {
  const { appId, appSecret } = getMetaConfig();
  const response = await fetch(
    graphUrl("debug_token", {
      input_token: inputToken,
      access_token: `${appId}|${appSecret}`,
    }),
  );
  return parseGraph<{
    data: {
      is_valid: boolean;
      expires_at?: number;
      scopes?: string[];
      user_id?: string;
    };
  }>(response);
}

export async function getFacebookProfile(accessToken: string) {
  const response = await fetch(
    graphUrl("me", {
      fields: "id,name,email,picture.type(large)",
      access_token: accessToken,
    }),
  );
  return parseGraph<{
    id: string;
    name: string;
    email?: string;
    picture?: { data?: { url?: string } };
  }>(response);
}

export async function getManagedPages(accessToken: string) {
  const response = await fetch(
    graphUrl("me/accounts", {
      fields: "id,name,access_token,category,tasks,picture.type(large)",
      access_token: accessToken,
    }),
  );
  return parseGraph<{
    data: Array<{
      id: string;
      name: string;
      access_token: string;
      category?: string;
      tasks?: string[];
      picture?: { data?: { url?: string } };
    }>;
  }>(response);
}

export async function publishPageFeed(params: {
  pageId: string;
  pageAccessToken: string;
  message: string;
  attachedMedia?: string[];
}) {
  const body = new URLSearchParams({
    message: params.message,
    access_token: params.pageAccessToken,
  });
  params.attachedMedia?.forEach((mediaId, index) => {
    body.set(`attached_media[${index}]`, JSON.stringify({ media_fbid: mediaId }));
  });

  const { graphVersion } = getMetaConfig();
  const response = await fetch(`https://graph.facebook.com/${graphVersion}/${params.pageId}/feed`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  return parseGraph<{ id: string }>(response);
}

export async function uploadPagePhoto(params: {
  pageId: string;
  pageAccessToken: string;
  imageUrl: string;
  published?: boolean;
}) {
  const body = new URLSearchParams({
    url: params.imageUrl,
    published: params.published === false ? "false" : "true",
    access_token: params.pageAccessToken,
  });

  const { graphVersion } = getMetaConfig();
  const response = await fetch(`https://graph.facebook.com/${graphVersion}/${params.pageId}/photos`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  return parseGraph<{ id: string; post_id?: string }>(response);
}

export async function publishPagePhoto(params: {
  pageId: string;
  pageAccessToken: string;
  imageUrl: string;
  caption: string;
}) {
  const body = new URLSearchParams({
    url: params.imageUrl,
    caption: params.caption,
    published: "true",
    access_token: params.pageAccessToken,
  });

  const { graphVersion } = getMetaConfig();
  const response = await fetch(`https://graph.facebook.com/${graphVersion}/${params.pageId}/photos`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  return parseGraph<{ id: string; post_id?: string }>(response);
}

export async function publishPagePhotos(params: {
  pageId: string;
  pageAccessToken: string;
  imageUrls: string[];
  caption: string;
}) {
  if (params.imageUrls.length === 1) {
    return publishPagePhoto({
      pageId: params.pageId,
      pageAccessToken: params.pageAccessToken,
      imageUrl: params.imageUrls[0],
      caption: params.caption,
    });
  }

  const uploaded = [];
  for (const imageUrl of params.imageUrls) {
    const photo = await uploadPagePhoto({
      pageId: params.pageId,
      pageAccessToken: params.pageAccessToken,
      imageUrl,
      published: false,
    });
    uploaded.push(photo.id);
  }

  return publishPageFeed({
    pageId: params.pageId,
    pageAccessToken: params.pageAccessToken,
    message: params.caption,
    attachedMedia: uploaded,
  });
}

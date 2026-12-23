export function buildFacebookPostMessage(caption?: string | null, affiliateLink?: string | null) {
  const text = caption?.trim() ?? "";
  const link = affiliateLink?.trim() ?? "";

  if (text && link && !text.includes(link)) {
    return `${text} ${link}`;
  }

  return text || link;
}

export function titleFromContent(content?: string | null) {
  const firstLine = content?.trim().split(/\r?\n/)[0] ?? "";
  return firstLine.slice(0, 80) || "Shopee post";
}

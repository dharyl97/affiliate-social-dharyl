export function buildFacebookPostMessage(caption?: string | null, affiliateLink?: string | null) {
  const text = caption?.trim() ?? "";
  const link = affiliateLink?.trim() ?? "";

  if (text && link && !text.includes(link)) {
    return `${text} ${link}`;
  }

  return text || link;
}

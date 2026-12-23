export const MAX_POST_IMAGES = 10;

export function parseStoredImages(value?: string | null) {
  if (!value) return [];
  const trimmed = value.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
      }
    } catch {
      return [trimmed];
    }
  }

  return [trimmed];
}

export function serializeStoredImages(values: string[]) {
  const images = values.map((value) => value.trim()).filter(Boolean);
  if (images.length === 0) return null;
  if (images.length === 1) return images[0];
  return JSON.stringify(images);
}

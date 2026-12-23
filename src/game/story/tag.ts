export function tagValue(tags: readonly string[] | null | undefined, key: string): string | undefined {
  if (!tags) return undefined;
  for (const tag of tags) {
    const t = tag.trim();
    if (t.startsWith(`${key}:`)) return t.slice(key.length + 1).trim();
  }
  return undefined;
}

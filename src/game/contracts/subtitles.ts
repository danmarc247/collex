/** Which of the story's new lines also run as subtitles. */

/** Everything the talk panel does not show already: the same words twice only hide the picture. */
export function subtitlesOf<T extends { readonly line: string }>(
  lines: readonly T[],
  talk: { readonly lines: readonly { readonly line: string }[] } | null | undefined,
): readonly T[] {
  if (!talk) return lines;
  const shown = new Set(talk.lines.map((l) => l.line));
  return lines.filter((l) => !shown.has(l.line));
}

/** What the hub shops are filled by: item level by progress, rarity by the character's level. */
export function restockContext(
  run: { readonly level: number; readonly deaths: number },
  itemLevel: number,
): { level: number; characterLevel: number; deaths: number } {
  return { level: itemLevel, characterLevel: Math.max(1, run.level), deaths: run.deaths };
}

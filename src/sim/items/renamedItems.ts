/** Items keep their name in the save. An item saved under an earlier name shows its present one. */

import { RENAMED_BASES, RENAMED_ITEMS } from './renamedItems.data';

const RENAMED: ReadonlyMap<string, string> = new Map(RENAMED_ITEMS);

/** Words that the generator used to add around a base name: tier 5 at the end, tier 6 on either side. */
const RENAMED_PARTS: readonly (readonly [RegExp, string])[] = [
  [/^(.+), (?:Take|Batch) \d+$/, 'Prototype $1'],
  [/^(.+), (?:Cut|Lot) \d+$/, 'Precision $1'],
  [/^(.+), (?:Reel|Series) \d+$/, 'Masterwork $1'],
  [/^(.+), (?:Slate|Unit) \d+$/, 'Experimental $1'],
  [/^(.+) of the Unpaid Intern$/, 'K-03\u2019s $1'],
  [/^(.+) \[REDACTED\]$/, 'Cell Seven\u2019s $1'],
  [/^(.+) \((?:Unscripted|Unregistered)\)$/, 'Ordinance 114 $1'],
  [/^(?:Focal Length|Null Index): (?=.)/, 'Anselm Tern\u2019s '],
  [/^(?:Off-Camera|Off-Grid) (?=.)/, 'Low Tide '],
  [/^(.+) of No Fixed (?:Scene|Address)$/, 'Quarters 4-K $1'],
  [/^Re-Gaffed (?=.)/, 'Rewired '],
];

export function presentItemName(name: string): string {
  const whole = RENAMED.get(name);
  if (whole) return whole;
  let text = name;
  for (const [before, now] of RENAMED_PARTS) text = text.replace(before, now);
  for (const [before, now] of RENAMED_BASES)
    if (text.endsWith(before)) return text.slice(0, -before.length) + now;
  return text;
}

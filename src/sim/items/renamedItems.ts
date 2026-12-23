/** Items keep their name in the save. An item saved under an earlier name shows its present one. */

const RENAMED: ReadonlyMap<string, string> = new Map([
  ['Stand-In\u2019s Sneakers', 'Proxy Frame\u2019s Sneakers'],
  ['The Boom Operator\u2019s Regret', 'The Signal Rigger\u2019s Regret'],
  ['Continuity Error', 'Checksum Error'],
  ['Hero Prop Slug Gun', 'Decommissioned Slug Gun'],
  ['Stunt Double\u2019s Visor', 'Body Double\u2019s Visor'],
  ['Last Reel Overcoat', 'Last Shift Overcoat'],
  ['Best Boy\u2019s Grips', 'Line Rigger\u2019s Grips'],
  ['Prop Brick', 'Foam Brick'],
  ['Budget Cut', 'Austerity'],
  ['Second Take', 'Afterimage'],
  ['Cut to Black', 'Blackout'],
  // A relic, not the tier 6 template of the same form below.
  ['Focal Length: Adequate', 'Focal Length: Adequate'],
]);

/** Name parts that the generator used to add around a base name. */
const RENAMED_PARTS: readonly (readonly [RegExp, string])[] = [
  [/^Re-Gaffed (?=.)/, 'Re-Soldered '],
  [/, Take (?=\d+$)/, ', Batch '],
  [/, Cut (?=\d+$)/, ', Lot '],
  [/, Reel (?=\d+$)/, ', Series '],
  [/, Slate (?=\d+$)/, ', Unit '],
  [/ \(Unscripted\)$/, ' (Unregistered)'],
  [/^Focal Length: (?=.)/, 'Null Index: '],
  [/^Off-Camera (?=.)/, 'Off-Grid '],
  [/ of No Fixed Scene$/, ' of No Fixed Address'],
];

export function presentItemName(name: string): string {
  return (
    RENAMED.get(name) ?? RENAMED_PARTS.reduce((text, [before, after]) => text.replace(before, after), name)
  );
}

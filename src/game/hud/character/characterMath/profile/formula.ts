/** One formula text of the hover and focus hints. */

import type { CombatFormulaEntry, CombatFormulaKey } from './types';

export function buildFormulaEntry(
  key: CombatFormulaKey,
  label: string,
  equation: string,
  expanded: string,
  valueText: string,
): CombatFormulaEntry {
  return { key, label, equation, expanded, valueText };
}

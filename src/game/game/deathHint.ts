/** One hint against what killed the player. Every sentence states a rule of `src/sim`; tests hold each one to it. */

import type { KillingBlow } from '../../sim/systems';
import { STR } from '../contracts/strings';

export function deathHint(blow: Pick<KillingBlow, 'kind' | 'source'>): string {
  const special: Readonly<Record<string, string>> = STR.dead.hintsBySource;
  return special[blow.source.id] ?? STR.dead.hints[blow.kind];
}

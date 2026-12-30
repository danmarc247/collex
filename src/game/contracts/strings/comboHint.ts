import { SKILL_DEFS } from '../../../sim/systems';

const poison = SKILL_DEFS.slurry_trench.name;
const burn = SKILL_DEFS.blood_orbit.name;

/** The one prompt that teaches Volatile Slag. `keys` are the printed keys, empty for a skill on no key. */
export const comboHint = {
  label: 'First combination',
  close: 'Close',
  inOrder: (keys: readonly [string, string]) => `${poison} [${keys[0]}], then ${burn} [${keys[1]}].`,
  why: 'Poison, then burn: Volatile Slag. The floor is not insured.',
  noKey: (missing: { poison: boolean; burn: boolean }, panelKey: string) => {
    const who =
      missing.poison && missing.burn ? `${poison} and ${burn} are` : `${missing.poison ? poison : burn} is`;
    return `${who} on no key. Skill panel${panelKey ? ` [${panelKey}]` : ''}.`;
  },
} as const;

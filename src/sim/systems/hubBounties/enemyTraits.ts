/**
 * What the threat dossier says about the enemy traits of Sector I. Every line is built from the table the
 * enemies themselves use, so the board cannot promise a trait or an effect the player never meets.
 */
import {
  ENEMY_AFFIX_IDS,
  ENEMY_AFFIX_POOL,
  type EnemyAffixAilment,
  type EnemyAffixDef,
  type EnemyAffixId,
  SECTOR1_BARRED_AFFIXES,
} from '../enemyAffixes';

export interface RareAffixIntel {
  readonly id: EnemyAffixId;
  readonly name: string;
  readonly threatTag: string;
  readonly summary: string;
  readonly countermeasure: string;
}

const AILMENT_NAME: Readonly<Record<EnemyAffixAilment, string>> = {
  burn: 'Burn',
  poison: 'Poison',
  shock: 'Shock',
};

/** From this share on, a trait is named after its speed or its toughness. */
const NOTABLE = 1.2;
const HEAVY_ARMOR = 10;

const share = (mult: number, what: string): string | null => {
  const pct = Math.round((mult - 1) * 100);
  return pct === 0 ? null : `${pct > 0 ? '+' : '-'}${Math.abs(pct)}% ${what}`;
};

function kindOf(def: EnemyAffixDef): readonly [tag: string, countermeasure: string] {
  if (def.ailment) {
    return [
      `${AILMENT_NAME[def.ailment].toUpperCase()} // ON HIT`,
      'Dodge its attacks. Only a hit builds up the ailment.',
    ];
  }
  if (def.speedMult >= NOTABLE)
    return ['FAST // PURSUIT', 'Do not run. Wait for its attack, dodge and strike back.'];
  if (def.armorBonus >= HEAVY_ARMOR || def.hpMult >= NOTABLE) {
    return ['TOUGH // SLOW KILL', 'Clear the enemies around it first and leave it for last.'];
  }
  return ['STRONG // DAMAGE', 'Keep your distance until its attack is over.'];
}

function describe(def: EnemyAffixDef): RareAffixIntel {
  const [threatTag, countermeasure] = kindOf(def);
  const changes = [
    share(def.damageMult, 'damage'),
    share(def.hpMult, 'health'),
    share(def.speedMult, 'speed'),
    def.armorBonus > 0 ? `+${def.armorBonus} armor` : null,
  ].filter((text) => text !== null);
  const ailment = def.ailment ? ` Its hits build up ${AILMENT_NAME[def.ailment]}.` : '';
  return {
    id: def.id,
    name: def.label,
    threatTag,
    summary: `${changes.join(', ')}.${ailment}`,
    countermeasure,
  };
}

/** The traits enemies of Sector I can have, in the order of the shared table. */
export const SECTOR1_RARE_AFFIXES: readonly RareAffixIntel[] = ENEMY_AFFIX_IDS.filter(
  (id) => !SECTOR1_BARRED_AFFIXES.includes(id),
).map((id) => describe(ENEMY_AFFIX_POOL[id]));

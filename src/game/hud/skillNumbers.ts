/** What a skill does with the gear worn now, for the skill loadout: numbers and what they leave out. */

import './skillNumbers.css';
import { affixText, ITEM_SLOTS } from '../../sim/items';
import { skillCooldownSteps } from '../../sim/sheetNumbers';
import {
  conditionalAffixes,
  type Equipped,
  type LoadoutPreview,
  previewLoadout,
  previewSkill,
} from '../../sim/systems/loadoutPreview';
import { SKILL_DEFS, type SkillId } from '../../sim/systems/skills';
import { fmt1 } from './character/characterMath';
import { h } from './dom';
import { hitText } from './inventory/comparison';
import type { SkillCatalogItem, SkillProviderContext } from './skillProviderRegistry';
import { WITHOUT_AILMENTS } from './targetAilments';

const STEPS_PER_SECOND = 60;
/** Stats that change the damage of a hit when their condition holds. */
const HIT_STATS: readonly string[] = ['damage', 'damagePct', 'critPct', 'critDamagePct'];

export interface SkillNumbers {
  readonly metrics: readonly (readonly [label: string, value: string])[];
  readonly leftOut: readonly string[];
}

const seconds = (steps: number): string => `${fmt1(steps / STEPS_PER_SECOND)}s`;

function build(ctx: SkillProviderContext): { equipped: Equipped; loadout: LoadoutPreview } {
  const equipped = Object.fromEntries(ITEM_SLOTS.map((k) => [k, ctx.equipped[k] ?? null])) as Equipped;
  return {
    equipped,
    loadout: previewLoadout(equipped, ctx.characterLevel, ctx.chassisProfileId, ctx.sovereignCatalysts),
  };
}

/** Cooldown with the gear worn now, for the skill cards. */
export function skillCooldownText(item: SkillCatalogItem, ctx: SkillProviderContext): string {
  return seconds(skillCooldownSteps(build(ctx).loadout.stats, item.cooldownSteps));
}

export function skillNumbers(item: SkillCatalogItem, ctx: SkillProviderContext): SkillNumbers {
  const { equipped, loadout } = build(ctx);
  const def = Object.hasOwn(SKILL_DEFS, item.skillId) ? SKILL_DEFS[item.skillId as SkillId] : null;
  // Skills from other providers bring no phases: one hit per cooldown.
  const plain = {
    ...item,
    delivery: 'radial' as const,
    channeled: false,
    activeSteps: 0,
    windupSteps: 0,
    recoverySteps: 0,
  };
  const n = previewSkill(loadout, def ?? plain);
  const area = item.aoeRadius ? `${item.aoeRadius.toFixed(1)}m AoE` : `${item.range.toFixed(1)}m`;
  const placed = def?.delivery === 'strike' || def?.delivery === 'zone';
  const reach = def?.delivery === 'buff' ? 'Self' : placed ? `${area}, ${item.range.toFixed(1)}m away` : area;
  const hurts = item.damageMult > 0;
  // How many shots come back is up to the enemy.
  const steady = hurts && def?.delivery !== 'reflect';

  const leftOut: string[] = [];
  if (def) {
    if (steady) leftOut.push(WITHOUT_AILMENTS, 'Damage counts one target; every target in reach takes it.');
    if (def.delivery === 'reflect') leftOut.push('Hits once for every shot returned.');
    if (def.stagger > 0) leftOut.push(`Stagger ${def.stagger}`);
    if (def.iframes) leftOut.push(`Invulnerable for ${seconds(def.iframes)}`);
    if (def.energyOnHit) leftOut.push(`+${def.energyOnHit} energy per target hit`);
  }
  for (const affix of conditionalAffixes(equipped)) {
    if (HIT_STATS.includes(affix.stat)) leftOut.push(affixText(affix));
  }
  return {
    metrics: [
      ...(hurts ? ([['Avg hit', hitText(n.averageHit, n.hitsPerCast)]] as const) : []),
      ...(steady ? ([['DPS', fmt1(n.dps)]] as const) : []),
      ...(def?.lastsSteps
        ? ([[def.delivery === 'strike' ? 'Strikes after' : 'Lasts', seconds(def.lastsSteps)]] as const)
        : []),
      ['Energy', `${n.energyCost} EN`],
      ['Cooldown', seconds(n.cooldownSteps)],
      ['Charges', String(item.maxCharges)],
      ['Range / AoE', reach],
      ['Cancel', item.dodgeCancelable ? 'Dodge-Cancel' : 'Committed'],
    ],
    leftOut,
  };
}

/** Fills the metric grid of the skill inspector. */
export function renderSkillNumbers(grid: HTMLElement, { metrics, leftOut }: SkillNumbers): void {
  for (const [label, value] of metrics) {
    grid.append(
      h(
        'div',
        { class: 'slc-metric', 'data-metric': label },
        h('span', { class: 'slc-metric-label', text: label }),
        h('span', { class: 'slc-metric-val', text: value }),
      ),
    );
  }
  if (leftOut.length === 0) return;
  grid.append(
    h(
      'div',
      { class: 'slc-left-out', 'data-testid': 'skill-left-out' },
      h('span', { class: 'slc-metric-label', text: 'Not in the damage' }),
      h('ul', {}, ...leftOut.map((text) => h('li', { text }))),
    ),
  );
}

import { createRng, deriveSeed, type Rng } from '../core';
import { ACT5_RELIC_CATALOG, type Act5ParadoxRelicMeta, type Act5ZoneBossId } from '../enemies';
import { type DropRoll, generateItem, type IdSource } from '../items';
import { Clock } from '../world/traits';
import { inventory, must, run, type SimInternal } from './internal';
import { SKILL_DEFS } from './skills/definitions.data';

const bosses: Partial<Record<string, Act5ZoneBossId>> = {
  splintered_web: 'splintered_weaver',
  astrolabe_abyss: 'celestial_parallax',
  synaptic_cortex: 'cortex_node_zero',
};

export function makeSectorFiveRelic(rng: Rng, inv: IdSource, relic: Act5ParadoxRelicMeta, level: number) {
  const item = generateItem(rng, inv, { level, tier: relic.tier, kind: relic.slot, base: relic.base });
  item.name = relic.name;
  item.flavor = SKILL_DEFS[relic.action].description;
  // Keep the pole-cannon primary and replace one secondary with the signature.
  item.grantedSkills = [relic.action, ...(item.grantedSkills ?? []).slice(0, -1)];
  return item;
}

export function addSectorFiveRelics(sim: SimInternal, rolls: DropRoll[], zone: string, level: number) {
  const boss = bosses[zone];
  if (!boss) return;
  const { friction } = run(sim.world);
  const inv = inventory(sim.world);
  const seed = must(sim.world.get(Clock)).seed;
  for (const relic of ACT5_RELIC_CATALOG) {
    if (relic.sourceBossId !== boss || friction < relic.minFriction) continue;
    const rng = createRng(deriveSeed(seed, `trophy:${relic.id}:${inv.nextId}`));
    if (relic.tier === 6 && !rng.chance(0.06)) continue;
    const item = makeSectorFiveRelic(rng, inv, relic, level);
    rolls.push({ what: 'item', amount: 1, tier: item.tier, item });
  }
}

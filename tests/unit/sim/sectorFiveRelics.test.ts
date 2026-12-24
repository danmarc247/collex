import { expect, test } from 'vitest';
import { ACT5_RELIC_CATALOG } from '../../../src/sim/enemies/act5CollapseRoster';
import type { DropRoll } from '../../../src/sim/items';
import { ItemSchema } from '../../../src/sim/items/itemSchema';
import { inventory } from '../../../src/sim/systems/internal';
import { addSignatureRelic } from '../../../src/sim/systems/signatureDrop';
import { createSkillLoadout, skillsStep, syncGrantedSkills } from '../../../src/sim/systems/skills';
import { grantSovereignVictory } from '../../../src/sim/systems/sovereignVictory';
import { Drop, Health, Position, Run } from '../../../src/sim/world/traits';
import { clearZone } from '../fixtures/campaignRun';
import { makeSim, refSim, spawn } from './helpers';

function trophies(zone: string, friction: number, seed = 7) {
  const sim = refSim(seed);
  sim.world.set(Run, { friction });
  if (zone === 'finale') {
    expect(grantSovereignVictory(sim, { x: 0, z: 0 })).toBe(true);
    expect(grantSovereignVictory(sim, { x: 0, z: 0 })).toBe(false);
    return inventory(sim.world).items;
  }
  const drops: DropRoll[] = [];
  addSignatureRelic(sim, drops, zone, 55);
  return drops.flatMap((d) => (d.item ? [d.item] : []));
}

test('Zone trophies', () => {
  expect(trophies('splintered_web', 0)[0]?.name).toBe('Splintered Weaver Filament');
  expect(trophies('synaptic_cortex', 0)[0]?.name).toBe('Cortex Node Zero Carapace');
  expect(trophies('astrolabe_abyss', 49).map((i) => i.name)).toEqual(['Celestial Parallax Gimbal']);
  expect(trophies('astrolabe_abyss', 50).map((i) => i.name)).toEqual([
    'Celestial Parallax Gimbal',
    'Unredacted Astrolabe Gimbal',
  ]);
});
test('Finale trophies', () => {
  const base = trophies('finale', 0);
  expect(base.filter((i) => i.name === "Sovereign's Pale Pole-Cannon")).toHaveLength(1);
  expect(base.some((i) => i.tier === 6)).toBe(false);
  for (const f of [1, 24]) {
    const loot = trophies('finale', f);
    expect(loot.some((i) => i.name === 'Paradox Sovereign Shroud')).toBe(false);
    expect(loot.filter((i) => i.name === 'Unredacted Wet Room Singularity')).toHaveLength(1);
  }
});
test('Bind trophy', () => {
  const items = [
    ...['splintered_web', 'synaptic_cortex', 'astrolabe_abyss'].flatMap((z) => trophies(z, 50)),
    ...Array.from({ length: 5 }, (_, i) => trophies('finale', 25, i + 1)).flat(),
  ];
  const ids = new Set<string>();
  for (const meta of ACT5_RELIC_CATALOG) {
    const item = ItemSchema.parse(items.find((i) => i.name === meta.name));
    expect(item.kind).toBe(meta.slot);
    expect(item.tier).toBe(meta.tier);
    if (item.kind === 'weapon') expect(item.weaponClass).toBe('halberd');
    const bar = createSkillLoadout();
    syncGrantedSkills(bar, { [meta.slot]: item });
    const id = bar.slots[0].skillId;
    if (!id) throw Error(meta.name);
    expect(id).toBe(meta.action);
    ids.add(id);
    const sim = refSim();
    expect(skillsStep(sim, bar, { skill1: true })).toContainEqual(
      expect.objectContaining({ type: 'skillCast', skillId: id }),
    );
    for (let i = 0; i < 80; i++) skillsStep(sim, bar, {});
    expect(bar.activeSlot).toBe(-1);
    syncGrantedSkills(bar, {});
    expect(bar.slots[0].skillId).toBeNull();
  }
  expect(ids.size).toBe(7);
});
test.each([
  ['splintered_web', 'Splintered Weaver Filament'],
  ['astrolabe_abyss', 'Celestial Parallax Gimbal'],
  ['synaptic_cortex', 'Cortex Node Zero Carapace'],
])('campaign kill in %s spawns its named drop', (zone, name) => {
  const sim = makeSim({ scene: 'hub' });
  clearZone(sim, zone);
  const drops = [...sim.world.query(Drop)].map((e) => e.get(Drop)?.item?.name);
  expect(drops.filter((n) => n === name)).toHaveLength(1);
});

test.each(['event_horizon', 'blood_orbit'] as const)('%s reaches targets behind the player', (id) => {
  const sim = refSim();
  const foe = spawn(sim, 'standin', 12, 8);
  foe.set(Health, { hp: 10000, max: 10000 });
  const bar = createSkillLoadout();
  syncGrantedSkills(bar, { head: { id: 99, grantedSkills: [id] } });
  const events = skillsStep(sim, bar, { skill1: true, aimX: 12, aimZ: 18 });
  for (let i = 0; i < 60; i++) events.push(...skillsStep(sim, bar, {}));
  expect(events.filter((e) => e.type === 'skillHit')).toHaveLength(id === 'blood_orbit' ? 1 : 4);
  if (id === 'event_horizon') expect(foe.get(Position)?.z).toBeGreaterThan(8);
});

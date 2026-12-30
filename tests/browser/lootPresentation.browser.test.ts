import * as THREE from 'three/webgpu';
import { afterEach, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { AudioEngineCore } from '../../src/engine/audio/engine';
import { createAudioEngine } from '../../src/engine/audio/index';
import { resolveSound } from '../../src/engine/audio/sounds';
import { createCameraRig } from '../../src/game/camera';
import { createHudStore } from '../../src/game/hud';
import { createLoot } from '../../src/game/hud/floats';
import { createHudSync } from '../../src/game/hudSync';
import { presetFilter } from '../../src/game/lootFilter';
import { createLootPresentation } from '../../src/game/lootPresentation';
import { DecalBatch } from '../../src/game/view/fx/decals';
import { Drops } from '../../src/game/view/fx/drops';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { generateItem } from '../../src/sim/items';
import { step } from '../../src/sim/step';
import { inventory } from '../../src/sim/systems/internal';
import { pickupNearestItemDrop, spawnDrops } from '../../src/sim/systems/loot';
import { noActions } from '../../src/sim/world/actions';
import { Drop, Position } from '../../src/sim/world/traits';

const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const f of cleanup.splice(0)) f();
});
function setup(tier: 1 | 3 | 4 = 1, n = 1, known = true) {
  const sim = createSim({ scene: 'hub', seed: 7, skipPrologue: true }) as SimInternal;
  cleanup.push(() => destroySim(sim));
  const inv = inventory(sim.world);
  const focus = sim.level.start;
  const rig = createCameraRig(1);
  rig.snap(focus.x, focus.z);
  const sample = generateItem(sim.rng.loot, inv, { tier, level: 1, kind: 'boots' });
  if (known) inv.items.push(sample);
  else sample.base = 'unseen_boots';
  let rules = presetFilter('strict').rules;
  const loot = createLootPresentation(sim, () => rules);
  const sync = createHudSync(new THREE.Vector3(), { loot });
  const store = createHudStore();
  sim.events.length = 0;
  const rolls = Array.from({ length: n }, () => ({
    what: 'item' as const,
    amount: 1,
    tier,
    item: { ...sample, id: inv.nextId++, name: 'Smuggled Speaker Hammer' },
  }));
  const entities = spawnDrops(sim, focus.x, focus.z, rolls);
  const entity = entities[0];
  if (!entity) throw new Error('missing test drop');
  const frame = () => {
    const events = sim.events.splice(0);
    const sounds = loot.begin(events);
    store.setState(sync.build(sim, events, rig, focus, { w: 1280, h: 720 }, 1 / 60));
    return sounds;
  };
  return {
    sim,
    inv,
    focus,
    loot,
    store,
    entity,
    frame,
    setRules(next: typeof rules) {
      rules = next;
    },
  };
}
test('a hidden label leaves the gear in place and the normal pickup command puts it in the bag', () => {
  const { sim, store, entity, frame, setRules } = setup();
  const pos = entity.get(Position),
    item = entity.get(Drop)?.item;
  frame();
  expect(store.getState().loot).toHaveLength(0);
  expect(entity.get(Position)).toEqual(pos);
  setRules([]);
  frame();
  expect(store.getState().loot).toMatchObject([{ id: entity, name: item?.name }]);
  setRules(presetFilter('strict').rules);
  frame();
  expect(store.getState().loot).toHaveLength(0);
  step(sim, { ...noActions(), interact: true });
  expect(inventory(sim.world).items.at(-1)).toEqual(item);
  expect(sim.events).toContainEqual(expect.objectContaining({ type: 'pickup', entity }));
});
test('a compact tier four label and a rule change share the live drop cache', () => {
  const { frame, store, loot, setRules } = setup(4, 10);
  for (let i = 0; i < 300; i++) frame();
  expect(loot.evaluations).toBe(10);
  const labels = createLoot();
  labels.update(store.getState());
  expect(labels.el.querySelector('.loot-name')?.textContent).toBe('Speaker Hammer');
  expect(labels.el.querySelector('.loot-pips .tier-shape')).not.toBeNull();
  expect(store.getState().loot[0]).toMatchObject({ name: 'Speaker Hammer', tier: 4 });
  setRules([]);
  frame();
  frame();
  expect(loot.evaluations).toBe(20);
  labels.update(store.getState());
  expect(labels.el.querySelector('.tier-shape')).toBeNull();
  expect(store.getState().loot[0]?.name).toBe('Smuggled Speaker Hammer');
});
test('the border tells tiers apart without colour: two visible lines from tier four', () => {
  const host = document.createElement('div');
  document.body.append(host);
  const labels = createLoot();
  host.append(labels.el);
  cleanup.push(() => host.remove());
  const border = (tier: 1 | 3 | 4) => {
    const { frame, store, setRules } = setup(tier);
    setRules([]);
    frame();
    labels.update(store.getState());
    const style = getComputedStyle(labels.el.querySelector('.loot') as HTMLElement);
    return [style.borderTopStyle, Number.parseFloat(style.borderTopWidth)];
  };
  expect(border(1)).toEqual(['dashed', 1]);
  expect(border(3)).toEqual(['solid', 1]);
  // Below 3 px a browser draws a double border as one line.
  expect(border(4)).toEqual(['double', 3]);
});
test('beam off retains the item box and removes all beam and ring instances', () => {
  const { frame, sim, loot, setRules } = setup(3);
  const mat = new THREE.MeshBasicMaterial();
  const drops = new Drops(() => mat, 8, 16);
  drops.loot = loot;
  const decals = new DecalBatch(16, true, 'filter');
  cleanup.push(() => {
    drops.dispose();
    decals.dispose();
    mat.dispose();
  });
  const box = drops.group.getObjectByName('drop_item') as THREE.InstancedMesh;
  frame();
  drops.update(sim, 0, 1, decals);
  expect(box.count).toBe(1);
  expect(drops.beamCount).toBe(0);
  expect(decals.count).toBe(0);
  setRules([]);
  frame();
  drops.update(sim, 0, 1, decals);
  expect(box.count).toBe(1);
  expect(drops.beamCount).toBe(2);
  expect(decals.count).toBeGreaterThan(0);
});
test('sound none suppresses both voices even when pickup happens before the next render', async () => {
  const start = document.createElement('button');
  start.textContent = 'Audio';
  document.body.append(start);
  await userEvent.click(start);
  start.remove();
  const audio = (await createAudioEngine()) as AudioEngineCore;
  cleanup.push(() => audio.dispose());
  await audio.unlock();
  for (const sameFrame of [false, true]) {
    const { frame, sim, entity, focus } = setup();
    const listener = { ...focus, azimuth: 0, tick: 20 };
    if (!sameFrame) audio.handle(frame(), listener);
    expect(pickupNearestItemDrop(sim, undefined, entity)).toBe(true);
    audio.handle(frame(), listener);
    expect(audio.stats().oneShotsBusy).toBe(0);
  }
  const { frame, setRules, focus } = setup();
  setRules([
    { name: 'alert', enabled: true, conditions: {}, action: { label: 'full', beam: true, sound: 'alert' } },
  ]);
  const events = frame();
  expect(events.map(resolveSound)).toContain('drop_t5');
  audio.handle(events, { ...focus, azimuth: 0, tick: 30 });
  expect(audio.stats().oneShotsBusy).toBeGreaterThan(0);
});

test('first-of-base protection follows spawn order even if the second copy is picked up immediately', () => {
  const { sim, entity, frame, store, loot } = setup(1, 2, false);
  const second = sim.world.query(Drop).find((e) => e !== entity);
  if (!second) throw new Error('need both drops');
  expect(pickupNearestItemDrop(sim, undefined, second)).toBe(true);
  frame();
  expect(store.getState().loot).toMatchObject([{ id: entity }]);
  expect(loot.get(second)?.label).toBe('hidden');
  expect(loot.evaluations).toBe(2);
  frame();
  expect(loot.get(second)).toBeUndefined();
});

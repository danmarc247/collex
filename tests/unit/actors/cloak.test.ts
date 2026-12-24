/** A cloaked enemy is hard to see from afar and always fully visible for half a second before it hits. */
import type { Entity } from 'koota';
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { CLOAK, CloakView } from '../../../src/game/view/actors/cloak';
import { Drones } from '../../../src/game/view/actors/drones';
import { FigureBatches } from '../../../src/game/view/actors/figureBatches';
import { step } from '../../../src/sim/step';
import { forceSector3Affix, readSector3Behaviours } from '../../../src/sim/systems/sector3Behaviours';
import { noActions } from '../../../src/sim/world/actions';
import { Enemy, Health, Position, PrevPosition } from '../../../src/sim/world/traits';
import { foeInSight, galleryArena, playerPos, run } from '../fx/sectors/arena';

test('far away it fades out, and it comes back when the cloak ends', () => {
  const sim = galleryArena();
  const e = foeInSight(sim, 'runner', 11);
  const view = new CloakView();
  const at = { ...(e.get(Position) ?? playerPos(sim)) };
  for (let i = 0; i < 30; i++) {
    // held at 11 m
    e.set(Position, at);
    e.set(PrevPosition, at);
    run(sim, 1);
    view.update(sim, 1 / 60);
  }
  expect(view.hidden(e)).toBeGreaterThan(0.6);
  const st = readSector3Behaviours(sim)?.enemies.get(e);
  if (!st) throw new Error('no state');
  st.cloaked = false;
  for (let i = 0; i < 12; i++) view.update(sim, 1 / 60);
  expect(view.hidden(e)).toBe(0);
  sim.world.destroy();
});

test.each([
  ['runner', 'the player stands still', 0],
  ['runner', 'the player runs towards it', 1],
  ['enforcer', 'an Optic Mirage elite, standing player', 0],
  ['standin', 'an Optic Mirage elite, running player', 1],
] as const)('%s, %s: fully visible in the 30 steps before every hit', (kind, _name, move) => {
  const sim = galleryArena();
  const e = foeInSight(sim, kind, 11, kind !== 'runner');
  run(sim, 1);
  if (kind !== 'runner') forceSector3Affix(sim, e, 'optic_mirage');
  const view = new CloakView();
  let visibleFor = 0;
  let hits = 0;
  let wasHidden = false;
  const actions = noActions();
  // Fully faded before anybody moves: the worst case.
  const first = readSector3Behaviours(sim)?.enemies.get(e);
  if (first) first.cloaked = true;
  for (let i = 0; i < 30; i++) view.update(sim, 1 / 60);
  for (let i = 0; i < 900; i++) {
    // The cloak returns as early as possible.
    const st = readSector3Behaviours(sim)?.enemies.get(e);
    if (st && !st.cloaked && e.get(Enemy)?.state === 'chase') st.cloaked = true;
    const p = playerPos(sim);
    const at = e.get(Position) ?? p;
    const d = Math.hypot(at.x - p.x, at.z - p.z) || 1;
    // Closing in from both sides until the attack starts; whoever runs on leaves its marker.
    const run = e.get(Enemy)?.state === 'chase' ? move : 0;
    actions.moveX = (run * (at.x - p.x)) / d;
    actions.moveZ = (run * (at.z - p.z)) / d;
    sim.player?.set(Health, { hp: 9000, max: 9000 });
    step(sim, actions);
    view.update(sim, 1 / 60);
    if (view.hidden(e) > 0.5) wasHidden = true;
    if ((sim.player?.get(Health)?.hp ?? 0) < 9000) {
      hits++;
      expect(visibleFor).toBeGreaterThanOrEqual(30);
    }
    visibleFor = view.hidden(e) <= 0.05 ? visibleFor + 1 : 0;
  }
  expect(wasHidden).toBe(true);
  expect(hits).toBeGreaterThan(0);
  sim.world.destroy();
});

/** Ten plates and one lamp, drawn with the given share of the figure gone. */
function drawnParts(hidden: number, seed: number): { plates: number[]; lamps: number } {
  const batches = new FigureBatches();
  const geometry = new THREE.BoxGeometry();
  const material = new THREE.MeshBasicNodeMaterial();
  const node = new THREE.Object3D();
  const names = Array.from({ length: 10 }, (_, i) => `plate${i}`);
  for (const key of names) batches.add({ key, geometry, material, capacity: 2 });
  batches.add({ key: 'visor', geometry, material, capacity: 2, lamp: true });
  const parts = [...names, 'visor'].map((key) => ({ key, node, local: null, color: null }));
  batches.begin();
  batches.pushFigure(parts, hidden, seed);
  batches.end();
  const count = (key: string) =>
    (batches.group.getObjectByName(`figures_${key}`) as THREE.InstancedMesh | undefined)?.count ?? 0;
  const result = { plates: names.flatMap((key, i) => (count(key) ? [i] : [])), lamps: count('visor') };
  batches.dispose();
  return result;
}

test.each([0, 0.3, 0.77])('the plates of a figure switch off one after another (seed %f)', (seed) => {
  let before = drawnParts(0, seed);
  expect(before.plates).toHaveLength(10);
  for (let hidden = 0.06; hidden <= CLOAK.hidden; hidden += 0.06) {
    const now = drawnParts(hidden, seed);
    expect(before.plates.length - now.plates.length).toBeLessThanOrEqual(2);
    expect(before.plates).toEqual(expect.arrayContaining(now.plates));
    before = now;
  }
  // What is left can still be found: a few plates and every lamp.
  const least = drawnParts(CLOAK.hidden, seed);
  expect(least.plates.length).toBeGreaterThanOrEqual(1);
  expect(least.plates.length).toBeLessThanOrEqual(4);
  expect(least.lamps).toBe(1);
});

test('a cloaked drone fades to a faint shape and is still drawn', () => {
  const sim = galleryArena();
  const e = foeInSight(sim, 'drone', 11);
  let gone = 0;
  const cloaks = { hidden: (of: Entity) => (of === e ? gone : 0) } as CloakView;
  const drones = new Drones(4, cloaks);
  const p = playerPos(sim);
  const { inst } = drones as unknown as { inst: THREE.InstancedBufferAttribute };
  /** Its opacity, or 0 when it is not drawn. */
  const life = () => (drones.update(sim, 1, 0, p.x, p.z, 40) === 1 ? inst.getW(0) : 0);
  expect(life()).toBe(1);
  gone = CLOAK.hidden;
  expect(life()).toBeCloseTo(1 - CLOAK.hidden);
  drones.dispose();
  sim.world.destroy();
});

/** A cloaked enemy is hard to see from afar and always fully visible for half a second before it hits. */
import { expect, test } from 'vitest';
import { CloakView } from '../../../src/game/view/actors/cloak';
import { noActions } from '../../../src/sim/actions';
import { step } from '../../../src/sim/step';
import { forceSector3Affix, readSector3Behaviours } from '../../../src/sim/systems/sector3Behaviours';
import { Enemy, Health, Position, PrevPosition } from '../../../src/sim/traits';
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

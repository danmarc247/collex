/** Spec tactical-combat: only enemy danger wears stripes and crimson on the ground, also with effects reduced. */
import { afterEach, expect, test } from 'vitest';
import { QUALITY } from '../../../src/engine/quality';
import {
  createDropMaterial,
  createEnemyArsenalMaterial,
} from '../../../src/game/view/actors/arsenal/material';
import { type ActorLookup, Fx } from '../../../src/game/view/fx';
import { type DecalSpec, decalSpec } from '../../../src/game/view/fx/decals';
import { CameraBasis } from '../../../src/game/view/fx/shared';
import { createSim, destroySim } from '../../../src/sim/create';
import type { SimEvent } from '../../../src/sim/world/events';

const look: ActorLookup = {
  position: () => false,
  kind: () => 'standin',
  canStrike: () => true,
  player: { x: 0, z: 0, ok: true },
};
const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
});

/** Everything the effects of `events` draw on the floor during the next second. */
function floorMarks(events: readonly SimEvent[], calm: boolean): DecalSpec[] {
  const material = createEnemyArsenalMaterial();
  const fx = new Fx(QUALITY.low, material, (t) => createDropMaterial(t));
  const sim = createSim({ seed: 7, scene: 'reference' });
  cleanups.push(() => {
    fx.dispose();
    material.dispose();
    destroySim(sim);
  });
  fx.setReducedMotion(calm, calm);
  const drawn: DecalSpec[] = [];
  for (const batch of [fx.decalsAlpha, fx.decalsAdd]) {
    const push = batch.push.bind(batch);
    batch.push = (d) => {
      drawn.push({ ...decalSpec(), ...d, color: d.color.clone() });
      push(d);
    };
  }
  const cam = new CameraBasis();
  fx.onEvents(events, 0, look);
  for (let t = 0.05; t < 1; t += 0.05) fx.update(sim, 1, t, 0.05, cam);
  return drawn;
}

const at = { x: 1, z: 1 } as const;
const hit = { type: 'hit', target: 9, ...at, amount: 20, player: false, killed: true } as const;
const PLAYER_EFFECTS: readonly SimEvent[] = [
  ...(['rebar_halberd', 'shock_baton'] as const).map(
    (weapon) => ({ type: 'swing', entity: 1, weapon, x: 0, z: 0, angle: 0, arc: 2, range: 3 }) as const,
  ),
  { ...hit, crit: false },
  { ...hit, crit: true, element: 'shock' },
  { type: 'dodge', ...at, angle: 0 },
  { type: 'preciseDodge', ...at, energy: 15 },
  { type: 'death', entity: 9, kind: 'standin', ...at, elite: true },
  { type: 'death', entity: 9, kind: 'understudy', ...at, elite: false },
  ...(['strobe', 'mark', 'strike', 'guard', 'return', 'zone', 'boost'] as const).map(
    (effect) => ({ type: 'heroEffect', effect, ...at, radius: 3, angle: 0, arc: 1 }) as const,
  ),
];
/** Red with little green and blue: what a player could take for the marker of an attack. */
const looksLikeDanger = ({ color }: DecalSpec) => color.r > 2.5 * Math.max(color.g, color.b);

// Scenario: Player effects are not danger
test.each([
  ['full effects', false],
  ['reduced motion and flashing', true],
])('%s: no effect of the player is striped or crimson', (_, calm) => {
  for (const event of PLAYER_EFFECTS) {
    const name = `${event.type} ${'effect' in event ? event.effect : ''}`;
    const marks = floorMarks([event], calm);
    expect(marks.filter((m) => m.stripes > 0).length, name).toBe(0);
    expect(marks.filter(looksLikeDanger).length, name).toBe(0);
  }
});

test.each([
  ['full effects', false],
  ['reduced motion and flashing', true],
])('%s: the marker of an enemy strike keeps its stripes among them', (_, calm) => {
  const strike = { type: 'telegraph', entity: 5, kind: 'enforcer', ...at, angle: 0 } as const;
  const marks = floorMarks([...PLAYER_EFFECTS, { ...strike, arc: 1.5, range: 3, steps: 40 }], calm);
  expect(marks.some((m) => m.stripes > 0)).toBe(true);
});

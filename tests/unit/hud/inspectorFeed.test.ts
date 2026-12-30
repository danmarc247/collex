/** What the HUD is told about a rogue inspector: who, where, what to try, and how it ended. */
import { afterEach, expect, test } from 'vitest';
import type { CameraRig } from '../../../src/game/camera';
import { inspectorText as text } from '../../../src/game/contracts/strings/rogueInspectors';
import { inspectorMarkers } from '../../../src/game/hud/minimap/inspectorMarker';
import { createEnemyPass } from '../../../src/game/hudSync/enemies';
import { createInspectorFeed, INSPECTOR_CARD } from '../../../src/game/hudSync/inspector';
import type { Project } from '../../../src/game/hudSync/project';
import { killEnemy } from '../../../src/sim/systems/combat';
import type { SimInternal } from '../../../src/sim/systems/internal';
import {
  INSPECTOR_TECHNIQUES,
  orderInspector,
  readInspector,
} from '../../../src/sim/systems/rogueInspectors';
import { CHALLENGE_OF } from '../../../src/sim/systems/rogueInspectors/inspectors.data';
import { deployZone, enemiesOf } from '../fixtures/campaignRun';
import { closeAll, duel, putHero, replay, rivalOf, run, spotNear, wake } from '../sim/rogueInspectors/kit';

afterEach(closeAll);
const ZONE = 'splintered_web';
const beside = (sim: SimInternal) => readInspector(sim) ?? sim.level.start;

test('nothing is said before the warning; then a card for a while and a marker until the end', () => {
  const sim = replay(5, ZONE, { technique: 'barrage', floor: 1 });
  const feed = createInspectorFeed();
  const read = () => feed.read(sim, sim.level.start);
  expect(read()).toBeNull();
  expect(inspectorMarkers(read())).toEqual([]);

  putHero(sim, spotNear(sim, rivalOf(sim), 12, 16));
  run(sim, 1);
  const first = read();
  expect(first).toMatchObject({ technique: 'barrage', challenge: 'quick', phase: 'near', card: true });
  expect(inspectorMarkers(first)).toHaveLength(1);
  expect(read(), 'the HUD has nothing to do while nothing changes').toBe(first);

  // A hero who stands off is not reminded, but the map still knows.
  for (const e of enemiesOf(sim)) if (e !== rivalOf(sim)) e.destroy();
  putHero(sim, spotNear(sim, rivalOf(sim), 12, 16));
  run(sim, INSPECTOR_CARD.warning);
  expect(read()).toMatchObject({ phase: 'near', card: false });
  expect(inspectorMarkers(read())).toHaveLength(1);
});

test('in the fight it counts whole seconds, and the last word leaves by itself', () => {
  const sim = replay(5, ZONE, { technique: 'barrage', floor: 1 });
  const feed = createInspectorFeed();
  const read = () => feed.read(sim, beside(sim));
  sim.god = true;
  const rival = duel(sim, 6);
  wake(rival);
  run(sim, 2);
  expect(read()).toMatchObject({ phase: 'fight', card: true, seconds: 45, missed: false });
  run(sim, 120);
  expect(read()?.seconds).toBe(43);
  expect(feed.read(sim, { x: beside(sim).x + INSPECTOR_CARD.range + 1, z: beside(sim).z })?.card).toBe(false);

  killEnemy(sim, rival, false);
  run(sim, 1);
  expect(read()).toMatchObject({ phase: 'beaten', card: true, seconds: null, beaten: 1, challenges: 1 });
  expect(inspectorMarkers(read())).toEqual([]);
  run(sim, INSPECTOR_CARD.lastWord);
  expect(read()?.card).toBe(false);
});

test('no card and no marker without a rival', () => {
  const sim = replay(5, ZONE, 'none');
  run(sim, 5);
  expect(createInspectorFeed().read(sim, sim.level.start)).toBeNull();
});

test('the name plate says who it is, over the rival and over nobody else', () => {
  const sim = replay(5, ZONE, { technique: 'volley', floor: 1 });
  const project: Project = (_rig, x, _y, z) => ({ x, y: z, ok: true });
  const pass = createEnemyPass(project, { enemy: () => {} }, undefined);
  const plates = () => {
    pass.read(sim, 27, {} as CameraRig, beside(sim), { w: 100, h: 100 });
    return pass.bars.filter((bar) => bar.name.startsWith('INSPECTOR ')).map((bar) => [bar.id, bar.name]);
  };
  expect(pass.bars).toEqual([]);
  expect(plates()).toEqual([[rivalOf(sim) as number, text.plate(readInspector(sim)?.name ?? '')]]);
  expect(pass.bars.length).toBeGreaterThan(1);
  orderInspector(sim, 'none');
  deployZone(sim, ZONE);
  expect(plates()).toEqual([]);
});

test('the side is that of the map: up is north, right is east', () => {
  expect([text.side(0, -5), text.side(5, 0), text.side(0, 5), text.side(-5, 0)]).toEqual([
    'NORTH',
    'EAST',
    'SOUTH',
    'WEST',
  ]);
  expect(text.side(4, -4)).toBe('NORTH-EAST');
  expect(text.side(-4, 4)).toBe('SOUTH-WEST');
});

test('every technique has a line and an optional challenge in plain words', () => {
  const lines = INSPECTOR_TECHNIQUES.flatMap((id) => [text.technique(id), text.challenge(CHALLENGE_OF[id])]);
  expect(new Set(lines).size).toBe(6);
  for (const line of lines) expect(line.length).toBeLessThan(64);
  expect(lines.filter((line) => line.startsWith('OPTIONAL'))).toHaveLength(3);
});

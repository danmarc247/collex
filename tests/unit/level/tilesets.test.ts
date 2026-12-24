/** The 21 regional tilesets and which one a level gets (openspec/specs/regional-tilesets). */
import { afterEach, expect, test, vi } from 'vitest';
import { resolveTileset, TILESET_IDS, TILESETS } from '../../../src/game/view/level/tilesets';
import { createSim, destroySim } from '../../../src/sim/create';
import type { Level } from '../../../src/sim/level';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { noActions } from '../../../src/sim/world/actions';

afterEach(() => vi.unstubAllGlobals());

const level = (theme: string, seed: number, depth = 0) => ({ theme, seed, depth }) as unknown as Level;
const chosen = (theme: string, seed: number, depth = 0) => resolveTileset(level(theme, seed, depth)).id;

test('Complete record: every tileset sets every field, and its id is its key', () => {
  const fields = [
    'id label whiteMode bgColor fogColor fogDensity ambientScale floorMode wallMode enemyTreatment',
    'primaryAccent secondaryAccent floorTint wallTint wallTopTint wallEdgeTint wallHeightScale terraceStep',
  ]
    .join(' ')
    .split(' ');
  for (const id of TILESET_IDS) {
    const spec = TILESETS[id] as unknown as Record<string, unknown>;
    expect(spec.id).toBe(id);
    for (const field of fields) expect(spec[field], `${id}.${field}`).not.toBeUndefined();
  }
});

test('White biomes: the tilesets in white mode are the four of Sector IV', () => {
  expect(TILESET_IDS).toHaveLength(21);
  expect(TILESET_IDS.filter((id) => TILESETS[id].whiteMode).sort()).toEqual(
    ['frost_monolith', 'hub_bleach', 'schematic_vellum', 'white_void'].sort(),
  );
});

test('Hub at depth 0: the hub shows the projection sanctuary', () => {
  expect(chosen('hub', 7, 0)).toBe('projection_sanctuary');
});

test('Tenement by seed parity: an even seed gets the media deck, an odd one the noir', () => {
  expect(chosen('tenement', 8)).toBe('subdeck_media');
  expect(chosen('tenement', 9)).toBe('corroded_noir');
});

test('Stacks rotation: depth 1 and seed 7 give entry 8, the triptych monolith', () => {
  expect(chosen('stacks', 7, 1)).toBe('triptych_monolith');
});

test('Same level, same tileset: the choice does not change between two calls', () => {
  for (const theme of ['hub', 'tenement', 'foundry', 'stacks', 'reference'])
    for (const seed of [7, 8, 1000]) expect(chosen(theme, seed, 3)).toBe(chosen(theme, seed, 3));
});

test('Simulation unchanged: the same level under two tilesets has the same summary after the same steps', () => {
  const run = (tileset: string) => {
    vi.stubGlobal('window', { location: { search: `?tileset=${tileset}` } });
    const sim = createSim({ seed: 7, scene: 'tenement' });
    expect(resolveTileset(sim.level).id).toBe(tileset);
    const actions = { ...noActions(), moveX: 1, attack: true };
    for (let i = 0; i < 240; i++) step(sim, actions, 1 / 60);
    const summary = summarize(sim);
    destroySim(sim);
    return summary;
  };
  expect(run('white_void')).toEqual(run('corroded_noir'));
});

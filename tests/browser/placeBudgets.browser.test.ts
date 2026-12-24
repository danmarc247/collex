/**
 * Draw calls, triangles and texture memory of every outpost and Zone on the `low` tier in the running game,
 * against the limits in GAME.md. Takes minutes, so it only runs with `VITE_PLACE_BUDGETS=1`.
 */
import { expect, test } from 'vitest';
import { resolveTileset } from '../../src/game/view/level/tilesets';
import type { Command } from '../../src/sim/world/actions';
import { Enemy, Player, Position, PrevPosition } from '../../src/sim/world/traits';
import { FINALE_ZONE, ROUTE, saveAt } from '../unit/fixtures/campaignRoute';
import { withSavedGame } from './fixtures/savedGame';

const LIMIT = { calls: 150, triangles: 200_000, textureMB: 256 };
/** Places in a level that are looked at, spread evenly over its rooms and stations. */
const SPOTS = 8;

const sectors = ROUTE.map((stop) => ({
  depth: stop.depth,
  places: [stop.hub, ...stop.zones.map((zone) => zone.id), ...(stop.next ? [] : [FINALE_ZONE])],
}));

test.skipIf(import.meta.env.VITE_PLACE_BUDGETS !== '1').each(sectors)(
  'the places of the outpost at depth $depth stay within the low tier limits',
  async ({ depth, places }) => {
    const over: string[] = [];
    await withSavedGame(
      saveAt(depth, { cleared: 3, signed: true }),
      null,
      async ({ game, sim, renderer }) => {
        const send = (...commands: Command[]) => game.setActions({ commands });
        for (const [index, place] of places.entries()) {
          if (index > 0) {
            send({ type: 'debug_jump', destination: place });
            await game.frame();
            await game.frame();
          }
          expect(resolveTileset(sim.level).id).toBe(place);
          send({ type: 'god_mode', on: true });
          await game.frame();
          const peak = { calls: 0, triangles: 0, crowdCalls: 0, crowdTriangles: 0 };
          const look = async (frames: number, crowd: boolean) => {
            for (let i = 0; i < frames; i++) await game.frame();
            const { drawCalls, triangles } = renderer.info.render;
            const calls = crowd ? 'crowdCalls' : 'calls';
            const tris = crowd ? 'crowdTriangles' : 'triangles';
            peak[calls] = Math.max(peak[calls], drawCalls);
            peak[tris] = Math.max(peak[tris], triangles);
          };
          const asleep = [...sim.world.query(Enemy, Position)].flatMap((e) => e.get(Position) ?? []);
          const every = Math.ceil(asleep.length / SPOTS);
          const spots = [
            sim.level.start,
            ...sim.level.stations,
            ...asleep.filter((_, i) => i % every === 0).map(({ x, z }) => ({ x, z })),
          ];
          for (const spot of spots) {
            const hero = sim.world.queryFirst(Player);
            hero?.set(Position, { x: spot.x, z: spot.z });
            hero?.set(PrevPosition, { x: spot.x, z: spot.z });
            await look(3, false);
          }
          if (index > 0) {
            for (const kind of ['standin', 'runner', 'enforcer', 'heretic', 'drone'] as const) {
              send({ type: 'spawn_enemy', kind, count: 10, radius: 3 });
              await look(1, true);
            }
            send({ type: 'spawn_enemy', kind: 'understudy', count: 1, radius: 3 });
            game.setActions({ attack: true });
            for (let i = 0; i < 12; i++) await look(2, true);
            game.setActions({ attack: false });
          }
          const { textures, texturesSize, renderTargets, total } = renderer.info.memory;
          const row = {
            place,
            ...peak,
            enemies: sim.world.query(Enemy).length,
            textures,
            renderTargets,
            textureMB: Math.round(texturesSize / 1e5) / 10,
            totalMB: Math.round(total / 1e5) / 10,
          };
          console.info('PLACE_BUDGET', JSON.stringify(row));
          if (Math.max(peak.calls, peak.crowdCalls) > LIMIT.calls) over.push(`${place}: draw calls`);
          if (Math.max(peak.triangles, peak.crowdTriangles) > LIMIT.triangles)
            over.push(`${place}: triangles`);
          if (row.textureMB > LIMIT.textureMB) over.push(`${place}: texture memory`);
        }
      },
      true,
    );
    expect(over).toEqual([]);
  },
  1_500_000,
);

/**
 * What a Zone leaves on the graphics card, measured in the running game. Sector I runs always; the other
 * four take about 35 s each and run with `VITE_ZONE_MEMORY=1`.
 */
import { expect, test } from 'vitest';
import { memoryByCreator } from '../../src/engine/gpuMemory';
import { resolveTileset } from '../../src/game/view/level/tilesets';
import type { Command } from '../../src/sim/world/actions';
import { ROUTE, saveAt } from '../unit/fixtures/campaignRoute';
import { withSavedGame } from './fixtures/savedGame';

const ROUNDS = 3;
const trips = ROUTE.filter((_, i) => i === 0 || import.meta.env.VITE_ZONE_MEMORY === '1').map((stop, i) => ({
  stop,
  hub: stop.hub,
  // Another Zone of each Sector: first, second, third, first, second.
  zone: stop.zones[i % 3]?.id ?? stop.zones[0].id,
}));

// Scenario: Zone changes
test.each(trips)(
  'three trips from $hub to $zone leave nothing on the graphics card',
  async (trip) => {
    const { stop, hub, zone } = trip;
    await withSavedGame(
      saveAt(stop.depth, { cleared: 3, signed: true }),
      null,
      async ({ game, sim, renderer }) => {
        const go = async (place: string) => {
          const commands: Command[] = [{ type: 'debug_jump', destination: place }];
          game.setActions({ commands });
          for (let i = 0; i < 12; i++) await game.frame();
          expect(resolveTileset(sim.level).id).toBe(place);
        };
        const held: { bytes: number; rows: string[]; items: string[] }[] = [];
        for (let round = 0; round < ROUNDS; round++) {
          await go(zone);
          await go(hub);
          const rows = memoryByCreator(renderer.info.resources);
          const items = new Map<string, number>();
          for (const r of renderer.info.resources) {
            if (r.type === 'programs') continue;
            const key = `${r.type} ${r.name || '-'} ${r.size}`;
            items.set(key, (items.get(key) ?? 0) + 1);
          }
          held.push({
            bytes: rows.reduce((n, r) => n + r.textureBytes + r.bufferBytes, 0),
            rows: rows.map((r) => `${r.creator}: ${r.count}, ${r.textureBytes}, ${r.bufferBytes}`),
            items: [...items].map(([k, n]) => `${k} x${n}`),
          });
        }
        const [first, last] = [held[0], held[ROUNDS - 1]];
        if (!first || !last) throw new Error('no rounds');
        const added = last.items.filter((i) => !first.items.includes(i));
        console.info(
          'ZONE_MEMORY',
          JSON.stringify(
            { bytes: held.map((h) => h.bytes), first: first.rows, last: last.rows, added },
            null,
            1,
          ),
        );
        expect(first.bytes).toBeGreaterThan(1e6);
        expect(last.bytes, `left behind:\n${added.join('\n')}`).toBeLessThanOrEqual(first.bytes * 1.02);
      },
      true,
    );
  },
  600_000,
);

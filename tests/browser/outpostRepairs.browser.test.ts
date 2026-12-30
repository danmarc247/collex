/** The five repair sites in the running game on the `low` tier: prompt, key, picture, crew line and cost. */
import type * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { REPAIR_SITES, readRepair } from '../../src/sim/systems/outpostRepairs';
import { walkable } from '../../src/sim/world/nav';
import { Player, Position, PrevPosition } from '../../src/sim/world/traits';
import { saveAt } from '../unit/fixtures/campaignRoute';
import { withSavedGame } from './fixtures/savedGame';

/** GAME.md, `low` tier. */
const LIMIT = { calls: 150, triangles: 200_000 };
/** What a site may add in either state. */
const SITE = { calls: 1, triangles: 1300 };

// Scenario: Choosing a repair
test.each(REPAIR_SITES.map((site, depth) => ({ site, depth, id: site.id })))(
  '$id: the interact key turns the broken detail into the repaired one',
  async ({ site, depth }) => {
    const save = saveAt(depth, { cleared: 3, signed: true, level: 27 });
    await withSavedGame(
      { ...save, outpostRepairs: { unspent: 1, done: [] } },
      null,
      async ({ game, sim, scene, hud, renderer }) => {
        const mesh = (name: string): THREE.Mesh => {
          const found = scene.getObjectByName(`repair-site-${name}`);
          if (!found) throw new Error(`${name} is not in the picture`);
          return found as THREE.Mesh;
        };
        const [broken, repaired] = [mesh('broken'), mesh('repaired')];
        const prompt = () => hud.querySelector('[data-testid="hud-prompt"]')?.textContent ?? '';
        const frames = async (n: number) => {
          for (let i = 0; i < n; i++) await game.frame();
        };
        /** Cost of the shown state: the same settled picture with and without it. */
        const cost = async (shown: THREE.Mesh) => {
          const read = async () => {
            await frames(1);
            return { ...renderer.info.render };
          };
          const on = await read();
          shown.layers.mask = 0;
          const off = await read();
          shown.layers.mask = 1;
          expect(on.drawCalls).toBeLessThanOrEqual(LIMIT.calls);
          expect(on.triangles).toBeLessThanOrEqual(LIMIT.triangles);
          return { calls: on.drawCalls - off.drawCalls, triangles: on.triangles - off.triangles, total: on };
        };

        let spot: { x: number; z: number } | null = null;
        for (let i = 0; i < 24 && !spot; i++) {
          const a = 0.6 * Math.PI + (i * Math.PI) / 12;
          const p = { x: site.x + Math.sin(a) * 1.6, z: site.z + Math.cos(a) * 1.6 };
          if (walkable(sim.nav, p.x, p.z)) spot = p;
        }
        if (!spot) throw new Error('no room at the site');
        const hero = sim.world.queryFirst(Player);
        hero?.set(Position, { ...spot });
        hero?.set(PrevPosition, { ...spot });
        await frames(30);

        expect(prompt()).toContain('Repair the');
        expect([broken.visible, repaired.visible]).toEqual([true, false]);
        const before = await cost(broken);

        game.setActions({ interact: true });
        await frames(1);
        game.setActions({ interact: false });
        await frames(3);
        expect(readRepair(sim)?.repaired).toBe(true);
        expect(prompt()).not.toContain('Repair the');
        expect(hud.textContent).toContain(site.line);
        expect([broken.visible, repaired.visible]).toEqual([false, true]);
        const after = await cost(repaired);

        console.info('REPAIR_SITE', site.id, JSON.stringify({ before, after }));
        for (const { calls, triangles } of [before, after]) {
          expect(calls).toBeLessThanOrEqual(SITE.calls);
          expect(triangles).toBeLessThanOrEqual(SITE.triangles);
        }
      },
      true,
    );
  },
  90_000,
);

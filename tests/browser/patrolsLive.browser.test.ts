/**
 * Sleeping packs of Sectors I and II in the running game (Collex-4rc3): they walk their round without
 * waking, the drawn figures walk with them, and the whole pack wakes and closes in once it sees the player.
 */
import type { Entity } from 'koota';
import { expect, test } from 'vitest';
import type { JointedBatch } from '../../src/game/view/actors/jointedBatch';
import { hexToWorld } from '../../src/sim/core';
import { PACK_WANDER } from '../../src/sim/systems/enemies/wandering';
import { ENEMY } from '../../src/sim/tuning';
import { lineOfSight } from '../../src/sim/world/nav';
import { Enemy, Position, PrevPosition } from '../../src/sim/world/traits';
import { saveAt } from '../unit/fixtures/campaignRoute';
import { withSavedGame } from './fixtures/savedGame';

interface Spot {
  x: number;
  z: number;
}
const gap = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

test.each([
  ['Sector I', 0, 'corroded_noir'],
  ['Sector II', 1, 'sodium_lightbox'],
] as const)(
  '%s: sleeping enemies patrol on screen, and the pack attacks what it sees',
  async (_sector, depth, zoneId) => {
    await withSavedGame(saveAt(depth, { level: 27 }), null, async ({ game, sim, scene }) => {
      const type = depth === 0 ? 'deploy_sector1_zone' : 'deploy_sector2_zone';
      game.setActions({ commands: [{ type, zoneId }] as never });
      await game.frame();
      await game.frame();
      const player = sim.player;
      if (!player) throw new Error('no player');
      const at = (e: Entity): Spot => {
        const p = e.get(Position) as Spot;
        return { x: p.x, z: p.z };
      };
      const sees = (a: Spot, b: Spot) => lineOfSight(sim.nav, sim.level, a.x, a.z, b.x, b.z);
      const isAwake = (e: Entity) => e.get(Enemy)?.awake === true;
      const all: Entity[] = [...sim.world.query(Enemy, Position)];

      // Ten seconds of the round, with the player still at the entrance.
      const start = new Map(all.map((e) => [e, at(e)]));
      const furthest = new Map(all.map((e) => [e, 0]));
      for (let i = 0; i < 20; i++) {
        game.step(30);
        for (const e of all) {
          furthest.set(e, Math.max(furthest.get(e) ?? 0, gap(at(e), start.get(e) as Spot)));
        }
      }
      const asleep = all.filter((e) => !isAwake(e));
      expect(asleep.length, 'still asleep').toBeGreaterThan(all.length * 0.9);
      const walkers = asleep.filter((e) => (furthest.get(e) ?? 0) > 1);
      expect(walkers.length, 'sleeping enemies that walk').toBeGreaterThan(20);

      const cells: Spot[] = [];
      for (let i = 0; i < sim.nav.walk.length; i++) {
        if (sim.nav.walk[i]) cells.push(hexToWorld(i % sim.nav.w, Math.floor(i / sim.nav.w)));
      }
      const stand = (p: Spot) => {
        player.set(Position, p);
        player.set(PrevPosition, p);
      };
      /** A cell that sees `e` from `min` to `max` metres, where nobody else is near enough to wake. */
      const lookout = (e: Entity, min: number, max: number): Spot | undefined =>
        cells.find((c) => {
          const d = gap(c, at(e));
          if (d < min || d > max || !sees(at(e), c)) return false;
          return all.every(
            (o) => o === e || !o.isAlive() || gap(at(o), c) > ENEMY.wakeRange + 1.5 || !sees(at(o), c),
          );
        });

      /** Whether the picture shows a body at this place: the instanced parts of all kinds of figure. */
      const drawnAt = (p: Spot): boolean => {
        let shown = false;
        scene.traverse((o) => {
          const body = o.userData.batch as JointedBatch | undefined;
          if (!body || !o.visible) return;
          for (const key of body.keys)
            for (let f = 0; f < body.count; f++)
              for (const m of body.matrices(key, f))
                if (gap({ x: m.elements[12], z: m.elements[14] }, p) < 0.4) shown = true;
        });
        return shown;
      };

      // On screen but out of its sight: the figure takes the steps of the simulation.
      let watched: Entity | undefined;
      for (const e of walkers) {
        // Drones share one drawing and have no figure of their own.
        if (e.get(Enemy)?.kind === 'drone') continue;
        // Inside the quiet buffer a sleeper brakes and turns without patrolling.
        const spot = lookout(e, ENEMY.wakeRange + PACK_WANDER.quiet + 0.8, ENEMY.wakeRange + 4);
        if (!spot) continue;
        stand(spot);
        await game.frame();
        await game.frame();
        const from = at(e);
        if (!drawnAt(from)) continue;
        // Only the first and the last picture are drawn; the steps between need none.
        let walked = 0;
        // Observe two rest-and-stroll cycles, including a possible five-second rest.
        for (let i = 0; i < 75 && walked < 0.8 && !isAwake(e); i++) {
          game.step(14);
          walked = gap(at(e), from);
        }
        await game.frame();
        if (walked < 0.8 || isAwake(e)) continue;
        watched = e;
        break;
      }
      if (!watched) throw new Error('no patrol could be watched');
      const e = watched;
      expect(drawnAt(at(e)), 'the drawn figure walked with the patrol').toBe(true);
      expect(isAwake(e)).toBe(false);

      // Step into its sight: the whole pack wakes and comes closer.
      const packId = e.get(Enemy)?.pack;
      const pack = all.filter((o) => o.isAlive() && o.get(Enemy)?.pack === packId);
      const near = cells.find((c) => {
        const d = gap(c, at(e));
        return d < ENEMY.wakeRange - 1 && pack.every((o) => gap(c, at(o)) > 5) && sees(at(e), c);
      });
      if (!near) throw new Error('no cell in sight of the patrol');
      stand(near);
      const before = Math.min(...pack.map((o) => gap(at(o), near)));
      game.step(30);
      expect(pack.filter((o) => o.isAlive() && !isAwake(o))).toEqual([]);
      let closest = before;
      let strikes = 0;
      for (let i = 0; i < 30; i++) {
        game.step(10);
        for (const o of pack) {
          if (!o.isAlive()) continue;
          closest = Math.min(closest, gap(at(o), at(player)));
          if (['windup', 'strike'].includes(o.get(Enemy)?.state ?? '')) strikes++;
        }
      }
      // Shooters stay where they are and fire; the others walk up to the player.
      expect(
        strikes > 0 || closest < before - 1,
        `attacks: ${strikes}, from ${before} m to ${closest} m`,
      ).toBe(true);
    });
  },
  180_000,
);

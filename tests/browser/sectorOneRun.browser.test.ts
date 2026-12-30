/**
 * Spec sector1-e2e-signoff: one whole run in the real game. Outpost-04 with a purchase and a deposit, the gate,
 * every floor of the first Zone, its boss and the way back. Each floor starts with fights by the player's own
 * weapon; the rest of the floor falls by the game's death path, because walking to 150 enemies tests nothing new.
 */
import { expect, test } from 'vitest';
import type { Game } from '../../src/game/game/types';
import { killEnemy } from '../../src/sim/systems/combat';
import { getSector1FloorDescent } from '../../src/sim/systems/flow';
import { LESSONS } from '../../src/sim/systems/hubLessons';
import type { SimInternal } from '../../src/sim/systems/internal';
import { Enemy, Health, Inventory, Position, Run } from '../../src/sim/world/traits';
import { withLiveGame } from './fixtures/liveGame';

const KILLS_BY_HAND = 3;

function must<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`missing ${what}`);
  return value;
}

const enemies = (sim: SimInternal) => [...sim.world.query(Enemy, Health)];

/** Walks to a point in short legs, as a click does. */
function walk(game: Game, x: number, z: number, there: () => boolean): void {
  for (let n = 0; n < 900 && !there(); n++) {
    game.setActions({ moveTo: { x, z } });
    game.step(6);
  }
  game.setActions({ moveTo: null });
  expect(there()).toBe(true);
}

async function press(game: Game): Promise<void> {
  game.setActions({ interact: true });
  await game.frame();
  game.setActions({ interact: false });
  await game.frame();
}

async function useStation(game: Game, kind: string): Promise<void> {
  const find = () => game.probe().stations.find((s) => s.kind === kind);
  const at = must(find(), kind);
  walk(game, at.x, at.z, () => (find()?.dist ?? 0) < 1.6);
  await press(game);
}

/** Presses one key as the player does and draws a frame. */
async function key(game: Game, code: string, value: string): Promise<void> {
  document.body.dispatchEvent(
    new KeyboardEvent('keydown', { code, key: value, bubbles: true, cancelable: true }),
  );
  document.body.dispatchEvent(new KeyboardEvent('keyup', { code, key: value, bubbles: true }));
  await game.frame();
}

/** Fights the nearest enemies with the equipped weapon until `kills` of them are down. */
async function fight(game: Game, sim: SimInternal, kills: number): Promise<void> {
  const goal = enemies(sim).length - kills;
  for (let n = 0; n < 2500 && enemies(sim).length > goal; n++) {
    const foe = game.probe().enemy;
    const hero = sim.player?.get(Position);
    if (!foe || !hero) break;
    game.setActions({
      moveTo: foe.dist > 1.8 ? { x: foe.x, z: foe.z } : null,
      aimX: foe.x - hero.x,
      aimZ: foe.z - hero.z,
      attack: foe.dist < 2.6,
    });
    game.step(4);
    if (n % 25 === 0) await game.frame();
  }
  game.setActions({ moveTo: null, attack: false, aimX: 0, aimZ: 0 });
  expect(enemies(sim).length).toBeLessThanOrEqual(goal);
}

async function leave(game: Game, sim: SimInternal): Promise<void> {
  const { x, z } = sim.level.exit;
  const near = () => {
    const p = sim.player?.get(Position);
    return !!p && Math.hypot(p.x - x, p.z - z) < 1.6;
  };
  walk(game, x, z, near);
  await press(game);
}

test('Outpost-04, a purchase, the stash, three floors, the boss and back without an error', async () => {
  await withLiveGame('hub', async ({ game, sim, hud, faults }) => {
    const button = (id: string) => must(hud.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`), id);
    const bag = () => must(sim.world.get(Inventory), 'bag');
    const run = () => must(sim.world.get(Run), 'run');

    // The merchant sells to a character that has had the lessons.
    Object.assign(sim, { seenBeatIds: new Set(LESSONS.map((l) => l.knot)) });

    // Outpost-04: buy from the merchant, then store it.
    game.setActions({ commands: [{ type: 'grant_currencies', scrip: 5000 }] });
    await game.frame();
    await useStation(game, 'merchant');
    const scrip = bag().currencies.scrip;
    button('buy-merchant-0').click();
    await game.frame();
    expect(bag().items).toHaveLength(1);
    expect(bag().currencies.scrip).toBeLessThan(scrip);
    await key(game, 'Escape', 'Escape');
    await key(game, 'KeyT', 't');
    must(hud.querySelector<HTMLButtonElement>('[data-testid="stash-bag-grid"] button'), 'bag slot').click();
    await game.frame();
    expect(bag().items).toHaveLength(0);

    await key(game, 'Escape', 'Escape');

    // The gate.
    await useStation(game, 'gate');
    button('gate-zone-corroded_noir').click();
    await expect
      .poll(
        async () => {
          await game.frame();
          return [run().scene, run().depth];
        },
        { timeout: 60_000 },
      )
      .toEqual(['tenement', 1]);

    game.setActions({ commands: [{ type: 'god_mode', on: true }] });
    const descent = must(getSector1FloorDescent(sim), 'descent');
    const floors: number[] = [];
    for (;;) {
      floors.push(descent.currentFloor);
      await fight(game, sim, KILLS_BY_HAND);
      for (const e of enemies(sim)) killEnemy(sim, e, false);
      await game.frame();
      if (descent.currentFloor === descent.totalFloors) break;
      const floor = descent.currentFloor;
      await leave(game, sim);
      await expect
        .poll(
          async () => {
            await game.frame();
            return descent.currentFloor;
          },
          { timeout: 60_000 },
        )
        .toBe(floor + 1);
    }
    expect(floors).toEqual([1, 2, 3]);

    // The boss comes after its warning and falls to the player's own weapon.
    for (let i = 0; i < 40 && !enemies(sim).length; i++) game.step(10);
    await game.frame();
    expect(enemies(sim).map((e) => e.get(Enemy)?.kind)).toContain('understudy');
    for (let i = 0; i < 40 && enemies(sim).length; i++) {
      game.setActions({ commands: [{ type: 'weaken_enemies' }] });
      await game.frame();
      await fight(game, sim, 1);
    }
    expect(descent.extractionGateOpen).toBe(true);

    await leave(game, sim);
    await expect
      .poll(
        async () => {
          await game.frame();
          return [run().scene, run().depth];
        },
        { timeout: 60_000 },
      )
      .toEqual(['hub', 0]);
    expect(faults).toEqual([]);
  });
}, 300_000);

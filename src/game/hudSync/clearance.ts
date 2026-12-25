/** The clearance gauge of a level: how many hostiles are left, the exit, the boss and the floor counter. */
import type { TraitRecord } from 'koota';
import { openingHostiles } from '../../sim/level';
import {
  type ClearanceHudMode,
  computeClearancePct,
  type LocalBossState,
  type StragglerPing,
  shouldRevealStragglerPings,
} from '../../sim/systems';
import type { SceneId } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import type { Run } from '../../sim/world/traits';
import { readDescent } from '../combatHudFeed';
import type { SectorClearanceHudInput } from '../hud/sectorClearanceHud/types';
import type { EnemyScan } from './enemies';

const NO_PINGS: readonly StragglerPing[] = Object.freeze([]);

export function createClearanceFeed() {
  let shown: SectorClearanceHudInput | null = null;
  /** The most hostiles this level had at once: what "100 %" means. */
  let initial = 0;
  let lastScene: SceneId | null = null;
  let lastInitial = -1;
  let lastRemaining = -1;
  let lastExitOpen = false;
  let lastBossState: LocalBossState | null = null;
  let lastDescent = '';

  const clear = (scene: SceneId | null): void => {
    shown = null;
    initial = 0;
    lastScene = scene;
    lastInitial = -1;
    lastRemaining = -1;
    lastExitOpen = false;
    lastBossState = null;
  };

  return {
    /** Null in the outposts. */
    read(
      sim: Sim,
      run: TraitRecord<typeof Run>,
      enemies: EnemyScan,
      levelChanged: boolean,
    ): SectorClearanceHudInput | null {
      if (run.scene === 'hub') {
        if (shown !== null) clear('hub');
        return shown;
      }
      const remaining = enemies.alive;
      if (levelChanged || lastScene !== run.scene) {
        initial = Math.max(remaining, openingHostiles(sim.level));
      } else if (remaining > initial) {
        initial = remaining;
      }
      const bossOnFloor = enemies.boss.id !== -1;
      const exitOpen = run.exitOpen;
      const descent = readDescent(sim, bossOnFloor);
      const telegraph = descent.telegraph;
      const bossState: LocalBossState = bossOnFloor
        ? 'boss_active'
        : telegraph
          ? 'telegraphing'
          : remaining === 0 && exitOpen
            ? 'defeated'
            : 'dormant';
      if (
        shown &&
        !levelChanged &&
        lastScene === run.scene &&
        lastInitial === initial &&
        lastRemaining === remaining &&
        lastExitOpen === exitOpen &&
        lastBossState === bossState &&
        lastDescent === descent.sig
      ) {
        return shown;
      }
      lastDescent = descent.sig;
      lastScene = run.scene;
      lastInitial = initial;
      lastRemaining = remaining;
      lastExitOpen = exitOpen;
      lastBossState = bossState;

      const defeated = Math.max(0, initial - remaining);
      const clearancePct = computeClearancePct(initial, defeated);
      const pingsActive = shouldRevealStragglerPings(remaining);
      const hudMode: ClearanceHudMode =
        bossState === 'boss_active'
          ? 'boss_banner'
          : telegraph
            ? 'telegraph'
            : exitOpen
              ? 'exit_unlocked'
              : 'clearance';
      shown = {
        hudMode,
        clearanceLabel: `CLEARANCE ${Math.round(clearancePct)}%`,
        clearancePct,
        initialHostiles: initial,
        defeatedHostiles: defeated,
        remainingHostiles: remaining,
        stragglerPingsActive: pingsActive,
        stragglerPings: pingsActive
          ? enemies.stragglers
              .slice(0, enemies.stragglerCount)
              .map((s): StragglerPing => ({ id: s.id, x: s.x, z: s.z }))
          : (NO_PINGS as StragglerPing[]),
        bossState,
        bossSummonTelegraph: telegraph?.bossSummonTelegraph ?? 0,
        telegraphAlert: telegraph?.hudAlert ?? null,
        telegraphBeacon: telegraph?.telegraphBeacon ? { ...telegraph.telegraphBeacon } : null,
        bossSpawnTile: telegraph?.bossSpawnTile ? { ...telegraph.bossSpawnTile } : null,
        exitGateUnlocked: exitOpen,
        guaranteedBossLootAwarded: false,
        floorDescent: descent.floorDescent(),
      };
      return shown;
    },
    reset: (): void => clear(null),
  };
}

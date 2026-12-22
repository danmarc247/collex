/**
 * The only pass over the enemies that the HUD makes per frame. It counts them and fills the enemy bars, the
 * boss on the floor, the last hostiles for the pings and the minimap lists, so no other module queries enemies.
 */

import { SECTOR1_BOSS_STAGGER_MAX } from '../../sim/ai/bossChoreography';
import type { Sim } from '../../sim/sim';
import { getEnemyLiveState } from '../../sim/systems/combat';
import { Enemy, Health, Position } from '../../sim/traits';
import type { CameraRig } from '../camera';
import { bossBarHeight } from '../hud/bossName';
import type { EnemyBarView } from '../hud/floats';
import { barLevel, barName, energyPercent, hasEnergyBar, healthPercent } from './enemyBars';
import type { MinimapSource } from './minimap';
import type { Project } from './project';
import { HUD_SYNC } from './tuning.data';
import type { Viewport } from './types';

/** The first boss that is awake or hurt. `id` is -1 when there is none; the rest is stale then. */
export interface ActiveBoss {
  id: number;
  hp: number;
  maxHp: number;
  stagger: number;
  staggered: boolean;
  stateSteps: number;
  state: string;
  archetypeId: string | undefined;
}

/** What a pass found. One object, overwritten by the next pass. */
export interface EnemyScan {
  alive: number;
  /** The first living enemies: `stragglerCount` entries count, the rest is left over from earlier frames. */
  readonly stragglers: { id: number; x: number; z: number }[];
  stragglerCount: number;
  readonly boss: ActiveBoss;
}

/** Pings are shown for the last few hostiles only, so no more than this many are kept. */
const MAX_STRAGGLERS = 5;
const BAR_RANGE2 = HUD_SYNC.enemyBarRange ** 2;

export function createEnemyPass(
  project: Project,
  minimap: Pick<MinimapSource, 'enemy'>,
  nameplatesEnabled: (() => boolean) | undefined,
) {
  const pool: EnemyBarView[] = [];
  const bars: EnemyBarView[] = [];
  const boss: ActiveBoss = {
    id: -1,
    hp: 0,
    maxHp: 1,
    stagger: 0,
    staggered: false,
    stateSteps: 0,
    state: 'idle',
    archetypeId: undefined,
  };
  const scan: EnemyScan = { alive: 0, stragglers: [], stragglerCount: 0, boss };

  const addStraggler = (id: number, x: number, z: number): void => {
    if (scan.stragglerCount >= MAX_STRAGGLERS) return;
    const s = scan.stragglers[scan.stragglerCount];
    if (!s) {
      scan.stragglers[scan.stragglerCount] = { id, x, z };
    } else {
      s.id = id;
      s.x = x;
      s.z = z;
    }
    scan.stragglerCount++;
  };

  const addBar = (
    id: number,
    x: number,
    y: number,
    pct: number,
    elite: boolean,
    isBoss: boolean,
    name: string,
    level: number,
    distance: number,
    hasEnergy: boolean,
    energyPct: number | undefined,
  ): void => {
    let b = pool[bars.length];
    if (!b) {
      b = { id, x, y, pct, elite, boss: isBoss, name, level, spawnLevel: level, distance, hasEnergy };
      pool[bars.length] = b;
    } else {
      b.id = id;
      b.x = x;
      b.y = y;
      b.pct = pct;
      b.elite = elite;
      b.boss = isBoss;
      b.name = name;
      b.level = level;
      b.spawnLevel = level;
      b.distance = distance;
      b.hasEnergy = hasEnergy;
    }
    if (hasEnergy && energyPct !== undefined) b.energyPct = energyPct;
    else delete b.energyPct;
    bars.push(b);
  };

  return {
    /** Same array every frame. */
    bars,
    read(
      sim: Sim,
      runLevel: number,
      rig: CameraRig,
      player: { x: number; z: number },
      vp: Viewport,
    ): EnemyScan {
      const { world } = sim;
      scan.alive = 0;
      scan.stragglerCount = 0;
      boss.id = -1;
      bars.length = 0;
      const allBars = nameplatesEnabled ? nameplatesEnabled() : true;
      world.query(Enemy, Position, Health).forEach((e) => {
        const E = e.get(Enemy);
        const p = e.get(Position);
        const h = e.get(Health);
        if (!E || !p || !h || h.hp <= 0 || E.state === 'dead') return;
        const id = e as number;
        scan.alive++;
        addStraggler(id, p.x, p.z);
        const isBoss = E.kind === 'understudy' || Boolean((E as { boss?: boolean }).boss);
        const live = getEnemyLiveState(world, e);
        if (isBoss && boss.id === -1 && (E.awake || h.hp < h.max)) {
          boss.id = id;
          boss.hp = Math.max(0, h.hp);
          boss.maxHp = Math.max(1, h.max);
          boss.staggered = E.state === 'stagger';
          boss.stagger = boss.staggered
            ? SECTOR1_BOSS_STAGGER_MAX
            : Math.max(0, Math.min(SECTOR1_BOSS_STAGGER_MAX, Math.round(E.stagger)));
          boss.stateSteps = E.stateSteps;
          boss.state = E.state;
          boss.archetypeId = live?.archetypeId;
        }
        const dx = p.x - player.x;
        const dz = p.z - player.z;
        const d2 = dx * dx + dz * dz;
        minimap.enemy(id, E, p, isBoss, d2);
        // A boss in the fight keeps its bar at any distance and even off the canvas.
        const bossBar = isBoss && (E.awake || d2 <= BAR_RANGE2 || h.hp < h.max);
        if (!bossBar && !(allBars && d2 <= BAR_RANGE2 && bars.length < HUD_SYNC.maxEnemyBars)) return;
        const y = isBoss ? bossBarHeight(sim.level, E.elite) : E.elite ? 2.4 : 2.05;
        const s = project(rig, p.x, y, p.z, vp);
        if (!s.ok && !bossBar) return;
        const hasEnergy = hasEnergyBar(E, live, isBoss);
        addBar(
          id,
          s.x,
          s.y,
          healthPercent(h.hp, h.max),
          E.elite,
          isBoss,
          barName(E, live, isBoss, sim.level.tilesetId),
          barLevel(E, live, runLevel),
          Math.sqrt(d2),
          hasEnergy,
          hasEnergy ? energyPercent(E) : undefined,
        );
      });
      return scan;
    },
  };
}

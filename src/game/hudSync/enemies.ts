/**
 * The only pass over the enemies that the HUD makes per frame. It counts them and fills the enemy bars, the
 * boss on the floor, the last hostiles for the pings and the minimap lists, so no other module queries enemies.
 */

import type { Entity, TraitRecord } from 'koota';
import type { Sim } from '../../sim/sim';
import { getBossPhase } from '../../sim/systems/bossChoreography';
import { getEnemyLiveState } from '../../sim/systems/combat';
import { Enemy, Health, Position } from '../../sim/traits';
import type { CameraRig } from '../camera';
import { BOSS_STAGGER_MAX, type BossHudState } from '../hud/bossHudState';
import { bossBarHeight } from '../hud/bossName';
import type { EnemyBarView } from '../hud/floats';
import { eid, storeOf } from '../view/fx/shared';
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
  phase: BossHudState['phase'];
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

type EnemyRead = Pick<
  TraitRecord<typeof Enemy>,
  'kind' | 'state' | 'stateSteps' | 'pack' | 'elite' | 'level' | 'awake' | 'stagger' | 'attackCooldown'
>;

export function createEnemyPass(
  project: Project,
  minimap: Pick<MinimapSource, 'enemy'>,
  nameplatesEnabled: (() => boolean) | undefined,
) {
  // The enemy being looked at, refilled for each one.
  const E: EnemyRead = {
    kind: 'standin',
    state: 'idle',
    stateSteps: 0,
    pack: 0,
    elite: false,
    level: 1,
    awake: false,
    stagger: 0,
    attackCooldown: 0,
  };
  const p = { x: 0, z: 0 };
  const h = { hp: 0, max: 0 };
  const pool: EnemyBarView[] = [];
  const bars: EnemyBarView[] = [];
  const boss: ActiveBoss = {
    id: -1,
    hp: 0,
    maxHp: 1,
    stagger: 0,
    staggered: false,
    phase: 1,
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
      const living = world.query(Enemy, Position, Health);
      const en = storeOf(world, Enemy);
      const at = storeOf(world, Position);
      const health = storeOf(world, Health);
      // `entity.get` builds a new object per trait, enemy and frame, so one object of each kind is refilled.
      for (let n = 0; n < living.length; n++) {
        const e = living[n] as Entity;
        const id = e as number;
        const i = eid(id);
        h.hp = health.hp[i] ?? 0;
        h.max = health.max[i] ?? 0;
        E.state = en.state[i] ?? 'dead';
        if (h.hp <= 0 || E.state === 'dead') continue;
        E.kind = en.kind[i] ?? 'standin';
        E.elite = en.elite[i] ?? false;
        E.awake = en.awake[i] ?? false;
        E.pack = en.pack[i] ?? 0;
        E.level = en.level[i] ?? 0;
        E.stagger = en.stagger[i] ?? 0;
        E.stateSteps = en.stateSteps[i] ?? 0;
        E.attackCooldown = en.attackCooldown[i] ?? 0;
        p.x = at.x[i] ?? 0;
        p.z = at.z[i] ?? 0;
        scan.alive++;
        addStraggler(id, p.x, p.z);
        const isBoss = E.kind === 'understudy';
        const live = getEnemyLiveState(world, e);
        if (isBoss && boss.id === -1 && (E.awake || h.hp < h.max)) {
          boss.id = id;
          boss.hp = Math.max(0, h.hp);
          boss.maxHp = Math.max(1, h.max);
          boss.staggered = E.state === 'stagger';
          boss.stagger = boss.staggered
            ? BOSS_STAGGER_MAX
            : Math.max(0, Math.min(BOSS_STAGGER_MAX, Math.round(E.stagger)));
          boss.phase = getBossPhase(world, e);
          boss.state = E.state;
          boss.archetypeId = live?.archetypeId;
        }
        const dx = p.x - player.x;
        const dz = p.z - player.z;
        const d2 = dx * dx + dz * dz;
        minimap.enemy(id, E, p, isBoss, d2);
        // A boss in the fight keeps its bar at any distance and even off the canvas.
        const bossBar = isBoss && (E.awake || d2 <= BAR_RANGE2 || h.hp < h.max);
        if (!bossBar && !(allBars && d2 <= BAR_RANGE2 && bars.length < HUD_SYNC.maxEnemyBars)) continue;
        const y = isBoss ? bossBarHeight(sim.level, E.elite) : E.elite ? 2.4 : 2.05;
        const s = project(rig, p.x, y, p.z, vp);
        if (!s.ok && !bossBar) continue;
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
      }
      return scan;
    },
  };
}

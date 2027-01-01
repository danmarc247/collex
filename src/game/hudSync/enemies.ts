import { observeWorld } from '../../sim/observations';
/**
 * The only pass over the enemies that the HUD makes per frame. It counts them and fills the enemy bars, the
 * boss on the floor, the last hostiles for the pings and the minimap lists, so no other module queries enemies.
 */

import { readInspector } from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';
import type { CameraRig } from '../camera';
import { BOSS_STAGGER_MAX, type BossHudState } from '../contracts/bossHudState';
import { barPriority, type EnemyBarView, underRadar } from '../contracts/floats';
import { inspectorText } from '../contracts/strings/rogueInspectors';
import { barLevel, barName, energyPercent, hasEnergyBar, healthPercent } from './enemyBars';
import type { MinimapSource } from './minimap';
import type { Project } from './project';
import { HUD_SYNC } from './tuning.data';
import type { Viewport } from './types';

/** The first boss that is awake or hurt. `id` is -1 when there is none; the rest is stale then. */
export interface ActiveBoss {
  id: number;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  stagger: number;
  staggered: boolean;
  phase: BossHudState['phase'];
  state: string;
  archetypeId: string | undefined;
  level: number;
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

/** Match the layout tie-breaker, using screen coordinates then entity id. */
function later(x: number, y: number, id: number, other: EnemyBarView) {
  return y > other.y || (y === other.y && (x > other.x || (x === other.x && id > other.id)));
}

export function createEnemyPass(
  project: Project,
  minimap: Pick<MinimapSource, 'enemy'>,
  nameplatesEnabled: (() => boolean) | undefined,
) {
  const pool: EnemyBarView[] = [];
  const bars: EnemyBarView[] = [];
  const boss: ActiveBoss = {
    id: -1,
    x: 0,
    z: 0,
    hp: 0,
    maxHp: 1,
    stagger: 0,
    staggered: false,
    phase: 1,
    state: 'idle',
    archetypeId: undefined,
    level: 1,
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

  // Only find the weakest slot once the pool fills, then again after a replacement.
  const weakest = () => {
    let index = 0;
    for (let i = 1; i < bars.length; i++) {
      const a = bars[i] as EnemyBarView;
      const b = bars[index] as EnemyBarView;
      if ((a.priority ?? 0) < (b.priority ?? 0) || (a.priority === b.priority && later(a.x, a.y, a.id, b)))
        index = i;
    }
    return index;
  };

  const addBar = (
    index: number,
    priority: number,
    onScreen: boolean,
    id: number,
    x: number,
    y: number,
    pct: number,
    elite: boolean,
    name: string,
    level: number,
    distance: number,
    hasEnergy: boolean,
    energyPct: number | undefined,
  ): void => {
    let b = pool[index];
    const nextEnergy = hasEnergy && energyPct !== undefined ? energyPct : undefined;
    if (!b) {
      b = {
        id,
        x,
        y,
        pct,
        elite,
        name,
        level,
        spawnLevel: level,
        distance,
        hasEnergy,
        energyPct: nextEnergy,
      };
      pool[index] = b;
    } else {
      b.id = id;
      b.x = x;
      b.y = y;
      b.pct = pct;
      b.elite = elite;
      b.name = name;
      b.level = level;
      b.spawnLevel = level;
      b.distance = distance;
      b.hasEnergy = hasEnergy;
      b.energyPct = nextEnergy;
    }
    b.priority = priority;
    b.onScreen = onScreen;
    bars[index] = b;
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
      scan.alive = 0;
      scan.stragglerCount = 0;
      boss.id = -1;
      bars.length = 0;
      let replace = -1;
      const allBars = nameplatesEnabled ? nameplatesEnabled() : true;
      const rival = readInspector(sim);
      for (const row of observeWorld(sim).enemies) {
        const { id, enemy: E, position: p, health: h } = row;
        if (!h || h.hp <= 0 || E.state === 'dead') continue;
        scan.alive++;
        addStraggler(id, p.x, p.z);
        const isBoss = E.kind === 'understudy';
        const live = row.live ?? undefined;
        if (isBoss && boss.id === -1 && (E.awake || h.hp < h.max)) {
          boss.id = id;
          boss.x = p.x;
          boss.z = p.z;
          boss.hp = Math.max(0, h.hp);
          boss.maxHp = Math.max(1, h.max);
          boss.staggered = E.state === 'stagger';
          boss.stagger = boss.staggered
            ? BOSS_STAGGER_MAX
            : Math.max(0, Math.min(BOSS_STAGGER_MAX, Math.round(E.stagger)));
          boss.phase = row.phase;
          boss.state = E.state;
          boss.archetypeId = live?.archetypeId;
          boss.level = barLevel(E, live, runLevel);
        }
        const dx = p.x - player.x;
        const dz = p.z - player.z;
        const d2 = dx * dx + dz * dz;
        minimap.enemy(id, E, p, isBoss, d2);
        // A boss has the panel at the top of the screen, not a bar of its own.
        if (isBoss || !allBars || d2 > BAR_RANGE2) continue;
        const pct = healthPercent(h.hp, h.max);
        const distance = Math.sqrt(d2);
        const priority = barPriority(E.elite, pct, distance);
        if (replace < 0 && bars.length === HUD_SYNC.maxEnemyBars) replace = weakest();
        const last = replace < 0 ? undefined : bars[replace];
        if (last && priority < (last.priority ?? 0)) continue;
        const s = project(rig, p.x, E.elite ? 2.4 : 2.05, p.z, vp);
        if (!s.ok) continue;
        // Preserve the nearby candidate feed, but never let a clipped label
        // take a visible enemy's place or participate in overlap resolution.
        const onScreen = s.x >= 0 && s.x <= vp.w && s.y >= 0 && s.y <= vp.h && !underRadar(s.x, s.y, vp.w);
        if (last && (!onScreen || (priority === last.priority && later(s.x, s.y, id, last)))) continue;
        const hasEnergy = hasEnergyBar(E, live);
        addBar(
          last ? replace : bars.length,
          onScreen ? priority : -1,
          onScreen,
          id,
          s.x,
          s.y,
          pct,
          E.elite,
          id === rival?.id ? inspectorText.plate(rival.name) : barName(E, live),
          barLevel(E, live, runLevel),
          distance,
          hasEnergy,
          hasEnergy ? energyPercent(E) : undefined,
        );
        replace = -1;
      }
      return scan;
    },
  };
}

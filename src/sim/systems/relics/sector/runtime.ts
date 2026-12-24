/** What the relics of Sectors II to IV remember: gone with the level, never saved. */
import type { Entity } from 'koota';
import type { Level } from '../../../level';
import type { EnemyAilmentId } from '../../ailmentCombos';
import type { SimInternal } from '../../internal';
import { tickOf } from '../runtime';

export interface WeaponHit {
  readonly target: Entity;
  readonly x: number;
  readonly z: number;
}

export interface FrostColumn {
  readonly x: number;
  readonly z: number;
  readonly until: number;
}

interface SectorRelicRuntime {
  readonly level: Level;
  /** Weapon hits of the running step. Only a strike or a shot of the player adds one, never a relic. */
  hits: WeaponHit[];
  evaded: boolean;
  acquittalReadyAt: number;
  polesReadyAt: number;
  /** Ailments of an enemy slain in this step, and where it fell. */
  spill: { ids: EnemyAilmentId[]; x: number; z: number } | null;
  /** Enemies that got their ailment from the valve: they do not pass it on. */
  readonly spilledOn: Set<Entity>;
  valveReadyAt: number;
  /** Last weapon hit or skill. */
  lastActAt: number;
  /** Set while a new attack has not landed yet. */
  attackOpen: boolean;
  openers: { target: Entity; tick: number }[];
  accordReadyAt: number;
  ran: number;
  columns: FrostColumn[];
  escrowReadyAt: number;
}

const runtimes = new WeakMap<object, SectorRelicRuntime>();

export function sectorRelicRuntime(sim: SimInternal): SectorRelicRuntime {
  const known = runtimes.get(sim.world);
  if (known && known.level === sim.level) return known;
  const fresh: SectorRelicRuntime = {
    level: sim.level,
    hits: [],
    evaded: false,
    acquittalReadyAt: 0,
    polesReadyAt: 0,
    spill: null,
    spilledOn: new Set(),
    valveReadyAt: 0,
    lastActAt: tickOf(sim),
    attackOpen: false,
    openers: [],
    accordReadyAt: 0,
    ran: 0,
    columns: [],
    escrowReadyAt: 0,
  };
  runtimes.set(sim.world, fresh);
  return fresh;
}

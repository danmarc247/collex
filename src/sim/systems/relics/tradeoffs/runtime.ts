/** What the four trade-off relics remember: gone with the level, never saved. */
import type { Entity } from 'koota';
import type { Level } from '../../../level';
import type { ComboDetonationId } from '../../ailmentCombos/types';
import type { AilmentId } from '../../ailments';
import type { SimInternal } from '../../internal';

export interface WornAilment {
  readonly id: AilmentId;
  /** Tick at which it ends. */
  readonly until: number;
}

export interface FaultEcho {
  readonly at: number;
  readonly combo: ComboDetonationId;
  readonly host: Entity;
  readonly x: number;
  readonly z: number;
  /** Damage of the detonation before the splash share and the boss limit. */
  readonly damage: number;
  readonly hitDamage: number | undefined;
}

interface TradeoffRuntime {
  readonly level: Level;
  /** Ailments of the player at the end of the last step: a dodge can put out a burn at once. */
  worn: WornAilment[];
  skin: { decoy: Entity; carried: WornAilment[]; caught: Set<string> } | null;
  /** Paid strikes since the last pull. */
  strikes: number;
  echoes: FaultEcho[];
}

const runtimes = new WeakMap<object, TradeoffRuntime>();

export function tradeoffRuntime(sim: SimInternal): TradeoffRuntime {
  const known = runtimes.get(sim.world);
  if (known && known.level === sim.level) return known;
  const fresh: TradeoffRuntime = { level: sim.level, worn: [], skin: null, strikes: 0, echoes: [] };
  runtimes.set(sim.world, fresh);
  return fresh;
}

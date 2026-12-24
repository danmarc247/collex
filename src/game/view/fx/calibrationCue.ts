/** The mark of a calibration at the bench: sparks and a ring at the prop table, or a still ring that fades. */
import type { SimEvent } from '../../../sim/world/events';
import { PAL } from './fx-tuning';
import type { Particles } from './particles';
import type { Trails } from './trails';

export interface StationSpot {
  readonly kind: string;
  readonly x: number;
  readonly z: number;
}

const BENCH_TOP_M = 1.05;

export function calibrationCue(
  e: Extract<SimEvent, { type: 'vendor' }>,
  stations: readonly StationSpot[] | undefined,
  trails: Pick<Trails, 'shock'>,
  particles: Pick<Particles, 'burst'>,
  amount: number,
  time: number,
  calm: boolean,
): void {
  if (e.action !== 'calibrate') return;
  const bench = stations?.find((s) => s.kind === e.station);
  if (!bench) return;
  trails.shock('calibrate', bench.x, bench.z, 1, time, calm);
  if (!calm) particles.burst('sparks', bench.x, BENCH_TOP_M, bench.z, 0, PAL.amber, amount);
}

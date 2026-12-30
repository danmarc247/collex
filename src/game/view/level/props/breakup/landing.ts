/** The sound of pieces that hit the floor: by material and weight, never many at once. */
import type { AirSound } from '../../weather/airSound';
import type { PieceMaterial } from './piece';

const MOST = 3;
/** Seconds over which `MOST` sounds may start. */
const WINDOW = 0.1;
/** Metres per second below which a piece only scrapes. */
export const AUDIBLE = 1.1;

export type LandingSound = 'land_sheet' | 'land_block' | 'land_heavy' | 'land_glass';
export const landingSound = (material: PieceMaterial, weight: number): LandingSound =>
  material === 'glass'
    ? 'land_glass'
    : weight > 0.55
      ? 'land_heavy'
      : material === 'sheet'
        ? 'land_sheet'
        : 'land_block';

export class Landings {
  private readonly started: number[] = [];

  /** Loud ones first: call it with the hardest landing of a picture before the others. */
  play(name: LandingSound, x: number, z: number, time: number, into: AirSound[]): boolean {
    while (this.started.length && time - (this.started[0] as number) > WINDOW) this.started.shift();
    if (this.started.length >= MOST) return false;
    this.started.push(time);
    into.push({ name, x, z });
    return true;
  }
}

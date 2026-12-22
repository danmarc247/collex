/** Rounding and an empty counter per ailment. */

import type { ProvingAilment } from './modes.data';

export function emptyAilmentRecord(): Record<ProvingAilment, number> {
  return {
    stagger: 0,
    shock: 0,
    burn: 0,
    corrosive: 0,
    cryo: 0,
  };
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

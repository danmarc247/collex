/** Rounding, Friction limits and the slot check that all crafting modules share. */

import { ITEM_SLOTS, type ItemSlot } from '../types';

/** Rounds a number to `decimals` places deterministically to prevent binary float drift. */
export function roundFixed(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const scale = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * scale) / scale;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function clampFriction(friction: number): number {
  if (!Number.isFinite(friction) || friction <= 0) return 0;
  return Math.min(100, friction);
}

export function isGearSlot(kind: string): kind is ItemSlot {
  return (ITEM_SLOTS as readonly string[]).includes(kind);
}

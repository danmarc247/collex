/** Plain data of the rogue inspectors. A leaf module. */
import type { Entity } from 'koota';
import type { EnemyKind } from '../../level';

/** What a rival can do, each an ability that other elites already have. */
export const INSPECTOR_TECHNIQUES = ['volley', 'barrage', 'leap'] as const;
export type InspectorTechnique = (typeof INSPECTOR_TECHNIQUES)[number];

/** How a rival may be beaten for a line and a tally; ignoring it costs nothing. */
export type InspectorChallenge = 'untouched' | 'quick' | 'dry';

/** The challenge `quick` lasts this many steps from the first contact. */
export const QUICK_STEPS = 45 * 60;

/** The rival of one run: on which floor, who, with what. `place` picks among its legal elites, 0 to 1. */
export interface InspectorRoll {
  readonly floor: number;
  readonly technique: InspectorTechnique;
  readonly name: string;
  readonly place: number;
}

/** Overrides the roll in tests and reviews: no rival at all, or this one. */
export type InspectorOrder =
  'none' | { readonly technique: InspectorTechnique; readonly floor: number } | undefined;

/** The rival as it stands in this step. */
export interface Inspecting {
  readonly entity: Entity;
  readonly kind: EnemyKind;
  readonly level: number;
  readonly floorDamage: number;
  readonly x: number;
  readonly z: number;
}

/** What a character keeps: rivals beaten, and how many of them as asked. */
export interface InspectorTally {
  readonly beaten: number;
  readonly challenges: number;
}

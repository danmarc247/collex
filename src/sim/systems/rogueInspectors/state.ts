/** The rival of the loaded floor, and what a character keeps about rivals. */
import type { Entity } from 'koota';
import { z } from 'zod';
import type { Level } from '../../level';
import type { Sim } from '../../world/sim';
import type { TechniqueState } from './techniques';
import type { InspectorOrder, InspectorRoll, InspectorTally } from './types';

export interface InspectorState {
  /** The state is valid while this level is loaded. */
  readonly level: Level;
  readonly entity: Entity;
  readonly roll: InspectorRoll;
  /** Where it stood last. */
  x: number;
  z: number;
  /** Ticks; -1 before. Contact is the step in which it woke for the first time. */
  warnedAt: number;
  contactAt: number;
  beatenAt: number;
  /** The challenge can no longer be met. */
  missed: boolean;
  readonly technique: TechniqueState;
}

type SimWithInspector = Sim & {
  rogueInspector?: InspectorState | undefined;
  inspectorOrder?: InspectorOrder;
  rogueInspectors?: InspectorTally | undefined;
};

export function inspectorState(sim: Sim): InspectorState | undefined {
  const state = (sim as SimWithInspector).rogueInspector;
  return state?.level === sim.level ? state : undefined;
}

export function setInspectorState(sim: Sim, state: InspectorState | undefined): void {
  (sim as SimWithInspector).rogueInspector = state;
}

/** Tests and reviews choose the rival of the next floors; `undefined` gives the roll back. */
export function orderInspector(sim: Sim, order: InspectorOrder): void {
  (sim as SimWithInspector).inspectorOrder = order;
}
export const inspectorOrder = (sim: Sim): InspectorOrder => (sim as SimWithInspector).inspectorOrder;

const Count = z.number().int().min(0);
/** Damaged state is dropped as a whole: the count starts again and the character is untouched. */
export const InspectorTallySchema = z
  .object({ beaten: Count, challenges: Count })
  .refine((t) => t.challenges <= t.beaten, { error: 'more challenges met than rivals beaten' });

const NONE: InspectorTally = Object.freeze({ beaten: 0, challenges: 0 });

export const inspectorTally = (sim: Sim): InspectorTally => (sim as SimWithInspector).rogueInspectors ?? NONE;

export function countInspector(sim: Sim, met: boolean): void {
  const { beaten, challenges } = inspectorTally(sim);
  (sim as SimWithInspector).rogueInspectors = { beaten: beaten + 1, challenges: challenges + (met ? 1 : 0) };
}

export function inspectorTallyToSave(sim: Sim): InspectorTally | undefined {
  const tally = inspectorTally(sim);
  return tally.beaten > 0 ? { ...tally } : undefined;
}

export function applyInspectorTally(sim: Sim, tally: InspectorTally | undefined): void {
  (sim as SimWithInspector).rogueInspectors = tally ? { ...tally } : undefined;
}

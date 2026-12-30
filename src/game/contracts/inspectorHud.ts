/** What the HUD knows about the rogue inspector of the floor. */
import type { InspectorChallenge, InspectorTechnique } from '../../sim/systems/rogueInspectors/types';

export interface InspectorHudState {
  readonly name: string;
  readonly technique: InspectorTechnique;
  readonly challenge: InspectorChallenge;
  readonly phase: 'near' | 'fight' | 'beaten';
  /** The card shows for some seconds; the map keeps the marker while the rival lives. */
  readonly card: boolean;
  /** Compass side at the warning. It keeps still, so that it is read out once. */
  readonly side: string;
  readonly missed: boolean;
  /** Whole seconds left for a challenge against the clock, else null. */
  readonly seconds: number | null;
  readonly beaten: number;
  readonly challenges: number;
  readonly x: number;
  readonly z: number;
}

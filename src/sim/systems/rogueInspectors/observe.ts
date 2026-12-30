/** What the picture, the HUD and the sound may know about the rival of the loaded floor. */
import type { Sim } from '../../world/sim';
import { Clock } from '../../world/traits';
import type { BarrageAim } from '../arbiterBarrage';
import { CHALLENGE_OF, INSPECTOR } from './inspectors.data';
import { inspectorState, inspectorTally } from './state';
import type { InspectorChallenge, InspectorTally, InspectorTechnique } from './types';

export interface ObservedInspector {
  readonly id: number;
  readonly name: string;
  readonly technique: InspectorTechnique;
  readonly challenge: InspectorChallenge;
  /** `ahead`: not announced yet. `near`: announced, no contact. */
  readonly phase: 'ahead' | 'near' | 'fight' | 'beaten';
  /** The challenge can no longer be met, or was not. */
  readonly missed: boolean;
  readonly x: number;
  readonly z: number;
  /** Steps since the phase began. */
  readonly since: number;
  /** Steps left for the challenge `quick`. */
  readonly quickLeft: number;
  readonly tally: InspectorTally;
  /** The announced barrage, whose lanes no other view draws. */
  readonly barrage: { readonly aim: BarrageAim; readonly left: number; readonly warnSteps: number } | null;
}

export function readInspector(sim: Sim): ObservedInspector | null {
  const st = inspectorState(sim);
  if (!st) return null;
  const tick = sim.world.get(Clock)?.tick ?? 0;
  const { technique: t, roll } = st;
  const phase =
    st.beatenAt >= 0 ? 'beaten' : st.contactAt >= 0 ? 'fight' : st.warnedAt >= 0 ? 'near' : 'ahead';
  const from = { ahead: tick, near: st.warnedAt, fight: st.contactAt, beaten: st.beatenAt }[phase];
  return {
    id: st.entity as number,
    name: roll.name,
    technique: roll.technique,
    challenge: CHALLENGE_OF[roll.technique],
    phase,
    missed: st.missed,
    x: st.x,
    z: st.z,
    since: tick - from,
    quickLeft:
      st.contactAt < 0 ? INSPECTOR.quickSteps : Math.max(0, INSPECTOR.quickSteps - (tick - st.contactAt)),
    tally: inspectorTally(sim),
    barrage: t.barrageAim ? { aim: t.barrageAim, left: t.barrageIn, warnSteps: t.barrageWarnSteps } : null,
  };
}

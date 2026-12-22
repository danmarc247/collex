/** Decides what a person does next. */
import { createSutra } from '@yantra-core/sutra';
import type { HubRoutineState } from './ids.data';

export interface RoutineSutraEval {
  state: HubRoutineState;
  paused: boolean;
  facePlayer: boolean;
  triggerBark: boolean;
}

function buildHubRoutineSutraTree() {
  const rules = createSutra();

  rules.addCondition('inProximity', (d) => Boolean(d.inProximity));
  rules.addCondition(
    'shouldStayDwelling',
    (d) => !d.inProximity && (Boolean(d.singleWaypoint) || (d.dwellRemainingS as number) > 0),
  );
  rules.addCondition(
    'shouldTriggerProximityBark',
    (d) => Boolean(d.inProximity) && (d.barkTimer as number) <= 0 && (d.barkCooldown as number) <= 0,
  );

  rules.on('enter_paused_facing', (_d, _n, gs) => {
    const out = gs as RoutineSutraEval;
    out.state = 'paused_facing';
    out.paused = true;
    out.facePlayer = true;
  });

  rules.on('enter_dwelling', (_d, _n, gs) => {
    const out = gs as RoutineSutraEval;
    if (!out.paused) {
      out.state = 'dwelling';
    }
  });

  rules.on('enter_moving', (_d, _n, gs) => {
    const out = gs as RoutineSutraEval;
    if (!out.paused && out.state !== 'dwelling') {
      out.state = 'moving';
    }
  });

  rules.on('emit_proximity_bark', (_d, _n, gs) => {
    const out = gs as RoutineSutraEval;
    out.triggerBark = true;
  });

  const branches: readonly [string, string][] = [
    ['inProximity', 'enter_paused_facing'],
    ['shouldStayDwelling', 'enter_dwelling'],
    ['shouldTriggerProximityBark', 'emit_proximity_bark'],
  ];

  for (const [cond, action] of branches) {
    // biome-ignore lint/suspicious/noThenProperty: Sutra's rule AST requires the "then" property
    rules.addAction({ if: cond, then: [{ action }] });
  }

  return rules;
}

export const hubRoutineSutraTree = buildHubRoutineSutraTree();

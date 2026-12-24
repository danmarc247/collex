/** Load-Bearing Line: a critical rifle hit leaves a line that staggers each normal enemy crossing it once. */
import { Enemy, Position, PrevPosition } from '../../world/traits';
import { emit, must, type SimInternal } from '../internal';
import { crosses } from './geometry';
import { isNormalEnemy, type RelicLine, relicRuntime, staggerNormal, tickOf } from './runtime';
import { RELIC_RULES } from './tuning';

const RULE = RELIC_RULES.line;

function show(sim: SimInternal, l: RelicLine): void {
  emit(sim, {
    type: 'relic',
    effect: 'load_bearing_line',
    x: l.x0,
    z: l.z0,
    radius: 0.8,
    line: { x: l.x1, z: l.z1 },
  });
}

/** From the player to x, z. Shown again every few steps while it lasts. */
export function drawLine(sim: SimInternal, x: number, z: number): void {
  const rt = relicRuntime(sim);
  const from = must(must(sim.player).get(Position));
  const line: RelicLine = {
    x0: from.x,
    z0: from.z,
    x1: x,
    z1: z,
    until: tickOf(sim) + RULE.steps,
    crossed: new Set(),
  };
  rt.lines.push(line);
  if (rt.lines.length > RULE.max) rt.lines.shift();
  show(sim, line);
}

export function lineStep(sim: SimInternal): void {
  const rt = relicRuntime(sim);
  if (rt.lines.length === 0) return;
  const tick = tickOf(sim);
  rt.lines = rt.lines.filter((l) => tick <= l.until);
  for (const l of rt.lines) if (tick < l.until && (l.until - tick) % RULE.pulseSteps === 0) show(sim, l);
  for (const e of sim.world.query(Enemy, Position, PrevPosition)) {
    if (!isNormalEnemy(e)) continue;
    const now = must(e.get(Position));
    const before = must(e.get(PrevPosition));
    for (const l of rt.lines) {
      if (l.crossed.has(e) || !crosses(before, now, { x: l.x0, z: l.z0 }, { x: l.x1, z: l.z1 })) continue;
      l.crossed.add(e);
      staggerNormal(sim, e, 'load_bearing_line', now);
    }
  }
}

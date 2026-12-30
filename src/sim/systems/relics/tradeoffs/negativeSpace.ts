/** Undertow Hammer: every melee strike costs energy, and every third paid one pulls enemies in. */
import { type Entity, getStore } from 'koota';
import { Q_ENEMY_POS_BODY } from '../../../world/queries';
import { Body, Player, Position } from '../../../world/traits';
import { moveEnemy } from '../../collide';
import { emit, must, type SimInternal } from '../../internal';
import { isFixed } from '../../supportRoles/state';
import { isNormalEnemy } from '../runtime';
import { tradeoffRuntime } from './runtime';
import { TRADEOFF_RULES } from './tuning.data';

const RULE = TRADEOFF_RULES.space;

/** Pulls normal enemies toward the player. Elites, bosses and turrets stay. */
function pullIn(sim: SimInternal): void {
  const pe = must(sim.player);
  const at = must(pe.get(Position));
  const own = must(pe.get(Body)).radius;
  emit(sim, { type: 'relic', effect: 'negative_space', x: at.x, z: at.z, radius: RULE.radius });
  const position = getStore(sim.world, Position);
  const body = getStore(sim.world, Body);
  const spot = { x: 0, z: 0 };
  for (const e of sim.world.query(Q_ENEMY_POS_BODY) as readonly Entity[]) {
    if (!isNormalEnemy(e) || isFixed(sim.world, e)) continue;
    const row = (e as number) & 0xfffff;
    spot.x = position.x[row] as number;
    spot.z = position.z[row] as number;
    const dx = at.x - spot.x;
    const dz = at.z - spot.z;
    const d = Math.hypot(dx, dz);
    if (d > RULE.radius || d < 1e-6) continue;
    const radius = body.radius[row] as number;
    const pull = Math.min(RULE.pull, d - own - radius - RULE.gap);
    if (pull <= 0) continue;
    moveEnemy(sim.nav, spot, (dx / d) * pull, (dz / d) * pull, radius);
    position.x[row] = spot.x;
    position.z[row] = spot.z;
  }
}

/** Reads the swings of the player's own strikes. Call before an echo of a swing can join the events. */
export function negativeSpaceStep(sim: SimInternal): void {
  if (!sim.p.effects.has('negative_space')) return;
  const pe = must(sim.player);
  if (!sim.events.some((ev) => ev.type === 'swing' && ev.entity === (pe as number))) return;
  const P = must(pe.get(Player));
  // A strike that cannot pay still lands, but it does not count.
  if (P.energy < RULE.energy) return;
  pe.set(Player, { ...P, energy: P.energy - RULE.energy });
  const rt = tradeoffRuntime(sim);
  rt.strikes++;
  if (rt.strikes < RULE.strikes) return;
  rt.strikes = 0;
  pullIn(sim);
}

/**
 * Deterministic Kompute (`kompute@1.13.0`) Steering Adapter for `src/sim/`.
 *
 * Pure headless math (zero Three.js, zero DOM, fully deterministic) computing smooth
 * arrive + seek + neighbor separation steering impulses for high-density enemy packs.
 */
import { ArriveBehavior, SeekBehavior, Steerable, Vector3D } from 'kompute';
import { markUsed } from '../usage';

export interface SteerAgent {
  readonly x: number;
  readonly z: number;
  readonly vx: number;
  readonly vz: number;
  readonly maxSpeed: number;
}

export interface SteerOutput {
  readonly ax: number;
  readonly az: number;
}

// Reused scratch objects to avoid per-tick GC allocations across 200-480 active enemies.
const scratchPos = new Vector3D(0, 0, 0);
const scratchSize = new Vector3D(0.8, 1.8, 0.8);
const scratchTarget = new Vector3D(0, 0, 0);
const scratchAgent = new Steerable('sim-agent', scratchPos, scratchSize);
const seekBehavior = new SeekBehavior();
const arriveBehavior = new ArriveBehavior({ satisfactionRadius: 0.35, slowDownRadius: 1 });

/**
 * Computes a combined Kompute Arrive/Seek + Pack Separation acceleration vector in XZ plane.
 * Deterministic for identical inputs.
 */
export function computeKomputeSteer(
  agent: SteerAgent,
  targetX: number,
  targetZ: number,
  arriveRadius: number,
  neighbors: readonly { x: number; z: number }[],
  separationRadius = 1.35,
  separationWeight = 1.4,
): SteerOutput {
  markUsed('kompute');
  scratchAgent.position.set(agent.x, 0, agent.z);
  scratchAgent.velocity.set(agent.vx, 0, agent.vz);
  scratchAgent.maxSpeed = agent.maxSpeed;
  scratchAgent.maxAcceleration = agent.maxSpeed * 6;
  scratchTarget.set(targetX, 0, targetZ);
  scratchAgent.setTargetPosition(scratchTarget);

  let behavior: SeekBehavior | ArriveBehavior;
  if (arriveRadius > 0) {
    arriveBehavior.satisfactionRadius = Math.max(0.2, arriveRadius * 0.35);
    arriveBehavior.slowDownRadius = arriveRadius;
    behavior = arriveBehavior;
  } else {
    behavior = seekBehavior;
  }
  const res = behavior.compute(scratchAgent);
  let ax = Number.isFinite(res?.linear?.x) ? res.linear.x : 0;
  let az = Number.isFinite(res?.linear?.z) ? res.linear.z : 0;

  // Deterministic inverse-distance pack separation so 6-16 enemy squads fan out cleanly instead of stacking.
  const sepSq = separationRadius * separationRadius;
  let sx = 0;
  let sz = 0;
  for (let i = 0; i < neighbors.length; i++) {
    const n = neighbors[i];
    if (!n) continue;
    const dx = agent.x - n.x;
    const dz = agent.z - n.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > 0.0001 && d2 < sepSq) {
      const d = Math.sqrt(d2);
      const strength = (separationRadius - d) / separationRadius;
      sx += (dx / d) * strength;
      sz += (dz / d) * strength;
    }
  }
  ax += sx * agent.maxSpeed * separationWeight;
  az += sz * agent.maxSpeed * separationWeight;

  const mag = Math.hypot(ax, az);
  const cap = agent.maxSpeed * 6;
  if (mag > cap && mag > 0) {
    ax = (ax / mag) * cap;
    az = (az / mag) * cap;
  }
  return { ax, az };
}

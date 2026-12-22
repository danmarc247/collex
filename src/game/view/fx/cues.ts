/** Particle and ring cues of single events, kept out of the event switch in index.ts. */
import type { SimEvent } from '../../../sim/events';
import { PAL } from './fx-tuning';
import type { Particles } from './particles';
import type { Trails } from './trails';

const SPARK_SPACING = 0.8;

/** A ring where a relic or gem effect acted, sparks along a line. */
export function relicCue(
  e: Extract<SimEvent, { type: 'relic' }>,
  trails: Trails,
  particles: Particles,
  amount: number,
  time: number,
): void {
  const amber = e.effect === 'sodium_overdrive';
  if (!e.line) {
    trails.shock(amber ? 'slam' : 'static', e.x, e.z, e.radius, time);
    return;
  }
  const dx = e.line.x - e.x;
  const dz = e.line.z - e.z;
  const n = Math.max(1, Math.round(Math.hypot(dx, dz) / SPARK_SPACING));
  for (let i = 0; i <= n; i++) {
    particles.burst('sparks', e.x + (dx * i) / n, 0.25, e.z + (dz * i) / n, 0, PAL.cyan, amount * 0.25);
  }
}

export function hazardCue(
  e: Extract<SimEvent, { type: 'hazard' }>,
  trails: Trails,
  particles: Particles,
  amount: number,
  time: number,
): void {
  const hx = typeof e.x === 'number' ? e.x : 0;
  const hz = typeof e.z === 'number' ? e.z : 0;
  if (e.kind === 'vent_erupt') {
    particles.burst('sparks', hx, 0.45, hz, 0, PAL.amber, amount * 1.1);
    trails.shock('explosion', hx, hz, e.radius ?? 1.4, time);
  } else if (e.kind === 'ferro_surge') {
    particles.burst('staticSparks', hx, 0.4, hz, 0, PAL.cyan, amount * 0.75);
  } else if (e.kind === 'thermal_overheat' || e.kind === 'vent_telegraph') {
    particles.burst('sparks', hx, 0.35, hz, 0, PAL.amber, amount * 0.45);
  }
}

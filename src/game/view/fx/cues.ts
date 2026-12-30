/** Particle and ring cues of single events, kept out of the event switch in index.ts. */
import type { SimEvent } from '../../../sim/world/events';
import { PAL } from './fx-tuning';
import type { FlashLights } from './lights';
import type { Particles } from './particles';
import { sectorRelicCue } from './sectorRelicCue';
import type { Trails } from './trails';

const SPARK_SPACING = 0.8;

/** A ring where a relic or gem effect acted, sparks along a line. */
export function relicCue(
  e: Extract<SimEvent, { type: 'relic' }>,
  trails: Trails,
  particles: Particles,
  amount: number,
  time: number,
  calm: boolean,
): void {
  if (sectorRelicCue(e, trails, particles, amount, time, calm)) return;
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

export function abilityCue(
  e: Extract<SimEvent, { type: 'enemy_ability' }>,
  trails: Trails,
  particles: Particles,
  lights: FlashLights,
  amount: number,
  time: number,
): void {
  const color = e.action === 'chain_arc' || e.action === 'lunge' ? PAL.cyan : PAL.amber;
  const sparks = e.action === 'chain_arc' ? 'staticSparks' : 'sparks';
  particles.burst(sparks, e.x, 0.75, e.z, 0, color, amount * 0.85);
  if (e.action === 'armor_slam' || e.action === 'crucible') trails.shock('slam', e.x, e.z, 2.0, time);
  if (typeof e.tx === 'number' && typeof e.tz === 'number' && e.action === 'chain_arc') {
    lights.flash('static', e.tx, e.tz, time);
    particles.burst('staticSparks', e.tx, 0.8, e.tz, 0, PAL.cyan, amount * 0.7);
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
  } else if (e.kind === 'ferro_surge' || e.kind === 'power_surge') {
    particles.burst('staticSparks', hx, 0.4, hz, 0, PAL.cyan, amount * 0.75);
  } else if (e.kind === 'coolant_used' || e.kind === 'cleats_on') {
    particles.burst('staticSparks', hx, 0.4, hz, 0, PAL.cyan, amount * 0.6);
  } else if (e.kind === 'thermal_overheat' || e.kind === 'vent_telegraph') {
    particles.burst('sparks', hx, 0.35, hz, 0, PAL.amber, amount * 0.45);
  }
}

export function affixCue(
  e: Extract<SimEvent, { type: 'affix' }>,
  particles: Particles,
  amount: number,
): void {
  if (typeof e.x !== 'number' || typeof e.z !== 'number') return;
  const isStatic = e.affix === 'ferrofluid_surge' || e.affix === 'shielded';
  const color = isStatic ? PAL.cyan : PAL.amber;
  particles.burst(isStatic ? 'staticSparks' : 'sparks', e.x, 0.8, e.z, 0, color, amount * 0.75);
}

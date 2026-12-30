/**
 * Draws the floor hazards of the zones in Sectors IV and V from the frame snapshot.
 *
 * All zones share one look, unlike any attack marker: metal housings set into the floor around the
 * circle and a plain double line. During the warning their lamps light up one after another, like a
 * dial; when the last one burns, the hazard goes off. Only the centre, the colour and the effect
 * differ from zone to zone.
 */
import * as THREE from 'three/webgpu';
import { observeWorld } from '../../../../sim/observations';
import {
  isMarkedSquare,
  LATE_HAZARD_TUNING,
  type LateHazard,
  type LateHazardKind,
  type LateHazardSpec,
  type LateZoneHazards,
} from '../../../../sim/systems';
import type { SectorEffects, SectorFrame } from './frame';
import { HardwareBatch } from './hardwareBatch';
import { type HazardLayout, HazardLayouts } from './hazardLayout';
import { progressOf } from './marks';
import { PartBatch } from './partBatch';
import { buildEnergyParts, type EnergyPart } from './parts/energy';
import { buildHazardParts, type HazardPart } from './parts/hazardHardware';

export const HAZARD_LOOK = {
  /** Housings around a circle; walls may take some away. */
  lamps: 16,
  /** Metres from the player beyond which a hazard is not drawn. */
  seenWithin: 26,
  /** Steps an effect of a single step stays visible afterwards. */
  traceSteps: 14,
  /** Steps in which the plates of the next pattern come up. */
  riseSteps: 16,
  /** Width of the two edge lines, in metres. */
  lineWidth: 0.1,
  /** Strength of a discharge with reduced flashing. */
  calm: 0.45,
} as const;

/** A lamp that is off: black, so it differs from a lit one on every floor. */
const OFF = 0x0a0c10;

interface Tint {
  /** Lamps and energy. */
  lamp: number;
  /** Brightness of a lit lamp; on white floors a brighter one would wash out. */
  on: number;
  /** The double line on the floor; dark on the white floors of Sector IV. */
  line: number;
  /** Middle of the energy: 1 white, 0 its own colour. */
  core: number;
}
const TINT: Readonly<Record<LateHazardKind, Tint>> = {
  glare_flash: { lamp: 0x5a25e0, on: 1.2, line: 0x2a1f52, core: 0 },
  drafting_grid: { lamp: 0x0f5fe0, on: 1.2, line: 0x12305e, core: 0 },
  cryo_field: { lamp: 0x0c84b4, on: 1.2, line: 0x0f3c52, core: 0 },
  overloaded_floor: { lamp: 0xc8f06a, on: 1.35, line: 0xc8f06a, core: 1 },
  ring_beam: { lamp: 0x5aa8ff, on: 1.5, line: 0x9cc8ff, core: 0.5 },
  synaptic_surge: { lamp: 0xff5ad0, on: 1.35, line: 0xff9ae2, core: 1 },
  // Reads on the white floors of Sector IV as well as on the dark ones.
  power_cut: { lamp: 0xff8a1f, on: 1.35, line: 0xd97a00, core: 0.6 },
};

// The amber perimeter stays lit throughout the sweep, including the first step
// while the damaging band is still smaller than the central projector.
const RING_ACTIVE: Tint = { lamp: 0xff932d, on: 1.35, line: 0xffb646, core: 0.18 };

/** What an effect needs to draw itself. */
interface Scene {
  readonly f: SectorFrame;
  readonly h: LateHazard;
  readonly spec: LateHazardSpec;
  readonly at: HazardLayout;
  readonly tint: Tint;
  /** Steps in this phase at the moment that is drawn. */
  readonly now: number;
  /** Share of the warning that has passed; 0 outside of it. */
  readonly warn: number;
  /** 1 right after an effect of a single step, falling to 0; 0 outside of it. */
  readonly trace: number;
  /** Steps since the effect began, between two steps; -1 while it is not active. */
  readonly since: number;
}

/** The same value for the same place at any time: scatter without a random source. */
function scatter(a: number, b: number): number {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
}

export class ZoneHazardEffects implements SectorEffects {
  readonly group = new THREE.Group();
  readonly hardware: HardwareBatch<HazardPart>;
  readonly energy: PartBatch<EnergyPart>;
  private readonly layouts = new HazardLayouts(HAZARD_LOOK.lamps);

  constructor(metal: THREE.Material, glass: THREE.Material) {
    this.group.name = 'zone_hazards';
    this.hardware = new HardwareBatch('zone_hazards', buildHazardParts(), metal, { small: 420, large: 240 });
    this.energy = new PartBatch('zone_hazard_energy', buildEnergyParts(), glass, 260, 9);
    this.group.add(this.hardware.group, this.energy.mesh);
  }

  update(f: SectorFrame): void {
    this.hardware.begin();
    this.energy.begin();
    const { zone, contract } = observeWorld(f.sim).effects;
    for (const set of [zone, contract]) {
      if (!set) continue;
      for (const h of set.hazards)
        if (f.player && Math.hypot(h.x - f.player.x, h.z - f.player.z) <= HAZARD_LOOK.seenWithin)
          this.hazard(f, set, h);
    }
    this.hardware.end();
    this.energy.end();
  }

  private hazard(f: SectorFrame, zone: Pick<LateZoneHazards, 'spec'>, h: LateHazard): void {
    const { spec } = zone;
    // Steps in this phase at the moment that is drawn; alpha 1 is right after the last step.
    const now = Math.max(0, h.steps - 1 + f.alpha);
    const s: Scene = {
      f,
      h,
      spec,
      at: this.layouts.of(f.sim, zone, h),
      tint: spec.kind === 'ring_beam' && h.phase === 'active' ? RING_ACTIVE : TINT[spec.kind],
      now,
      warn: h.phase === 'warning' ? progressOf(spec.warnSteps - now, spec.warnSteps) : 0,
      trace: h.phase === 'idle' && h.cycle > 0 ? Math.max(0, 1 - now / HAZARD_LOOK.traceSteps) : 0,
      // The step that starts the effect is already counted.
      since: h.phase === 'active' ? Math.max(0, now - 1) : -1,
    };
    this.rim(s);
    this[spec.kind](s);
  }

  /** Lamps lit in the current step, 0 to all. */
  private litLamps(s: Scene): number {
    const n = s.at.rim.length;
    if (s.h.phase === 'active') return n;
    if (s.h.phase === 'warning') return Math.min(n, 1 + Math.floor((s.h.steps * n) / (s.spec.warnSteps - 1)));
    return 0;
  }

  private rim(s: Scene): void {
    const n = s.at.rim.length;
    const lit = this.litLamps(s);
    // An overloaded floor that waits for a step says so with four steady lamps.
    const waits = s.spec.kind === 'overloaded_floor' && s.h.phase === 'idle' && s.h.steps >= s.spec.idleSteps;
    s.at.rim.forEach((spot, i) => {
      const on = i < lit || (waits && i % Math.ceil(n / 4) === 0);
      this.hardware.put('housing', {
        ...spot,
        y: 0,
        ...this.lampOf(s, on),
      });
    });
    const strength = s.h.phase === 'idle' ? 0.5 : 1;
    for (const r of [0.17, -0.17])
      s.f.marks.ring(s.h.x, s.h.z, s.spec.radius + r, s.tint.line, strength, HAZARD_LOOK.lineWidth);
  }

  private lampOf(s: Scene, on: boolean): { color: number; glow: number } {
    return on ? { color: s.tint.lamp, glow: s.tint.on } : { color: OFF, glow: 0 };
  }

  /** The device in the middle; `lit` runs from 0 to 1. */
  private centre(s: Scene, part: HazardPart, lit: number): void {
    this.hardware.put(part, {
      x: s.h.x,
      y: 0,
      z: s.h.z,
      color: s.tint.lamp,
      glow: s.tint.on * (0.08 + 0.92 * Math.min(1, lit)),
    });
  }

  /** Strength of a discharge that is `left` (1 to 0) from its end. */
  private burst(s: Scene, left: number): number {
    return left * (s.f.calm ? HAZARD_LOOK.calm : 1);
  }

  /** A lamp whose rays end at walls: where no ray reaches, nothing hits. */
  private glare_flash(s: Scene): void {
    this.centre(s, 'iris', s.warn + this.burst(s, s.trace));
    if (s.warn === 0 && s.trace === 0) return;
    const flash = this.burst(s, s.trace);
    const wide = s.trace > 0 ? 0.35 + 0.65 * s.trace : 0.06 + 0.12 * s.warn;
    for (const r of s.at.rays)
      this.energy.put('beam', {
        x: s.h.x,
        y: 0.12,
        z: s.h.z,
        yaw: r.yaw,
        scale: [wide, 0.1, r.length],
        color: s.tint.lamp,
        glow: 1.2,
        alpha: s.trace > 0 ? flash : 0.35 + 0.45 * s.warn,
        core: s.tint.core,
      });
  }

  /** Plates lie on the squares that hit next, everything else is bare floor. */
  private drafting_grid(s: Scene): void {
    const { h } = s;
    // The squares have swapped by the time the flash is drawn: it belongs to the cycle before.
    const at = s.trace > 0 ? { ...h, cycle: h.cycle - 1 } : h;
    const fresh = h.phase === 'idle' && h.cycle > 0;
    const up = fresh ? Math.min(1, (s.now - HAZARD_LOOK.traceSteps) / HAZARD_LOOK.riseSteps) : 1;
    for (const p of s.at.plates) {
      if (!isMarkedSquare(at, p.x, p.z)) continue;
      this.hardware.put('grille', {
        ...p,
        y: s.trace > 0 ? 0.01 : 0.01 - 0.09 * (1 - up),
        color: s.tint.lamp,
        glow: s.tint.on * (s.trace > 0 ? 1 + 1.6 * this.burst(s, s.trace) : Math.max(0.12, s.warn)),
      });
      if (s.trace <= 0) continue;
      this.energy.put('beam', {
        x: p.x,
        y: 0.05,
        z: p.z,
        pitch: -Math.PI / 2,
        scale: [0.95, 0.95, 2.4 * s.trace],
        color: s.tint.lamp,
        glow: 1,
        alpha: this.burst(s, s.trace),
        core: s.tint.core,
      });
    }
  }

  /** The floor turns blue and ice grows out of it while the field chills. */
  private cryo_field(s: Scene): void {
    this.centre(s, 'vent', s.since >= 0 ? 1 : s.warn);
    if (s.since < 0) return;
    const grown = Math.min(1, (s.since + 2) / 10, (s.spec.activeSteps - s.since) / 14);
    s.f.marks.tint(s.h.x, s.h.z, s.spec.radius, s.tint.lamp, 0.5 * grown);
    const spikes = [
      [14, 0.86],
      [7, 0.45],
    ] as const;
    for (const [n, share] of spikes)
      for (let i = 0; i < n; i++) {
        const a = (i * Math.PI * 2) / n + scatter(i, n) * 0.12;
        const d = s.spec.radius * share * (1 + scatter(n, i) * 0.06);
        this.hardware.put('ice', {
          x: s.h.x + Math.sin(a) * d,
          y: 0,
          z: s.h.z + Math.cos(a) * d,
          yaw: a,
          pitch: 0.25 * scatter(i, 3),
          scale: [1.7, (0.85 + 0.3 * scatter(i, 7)) * Math.max(0.05, grown), 1.7],
          color: s.tint.lamp,
          glow: 0.8,
        });
      }
  }

  /** Seven floor plates; they break out of their seats and lie crooked while the ground is slow. */
  private overloaded_floor(s: Scene): void {
    const broken = s.since < 0 ? 0 : Math.min(1, (s.since + 1) / 5, (s.spec.activeSteps - s.since) / 20);
    const left = s.since < 0 ? 0 : 1 - s.since / s.spec.activeSteps;
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI) / 3 + Math.PI / 6;
      const d = i === 6 ? 0 : 1.86;
      this.hardware.put('slab', {
        x: s.h.x + Math.sin(a) * d,
        y: 0.2 * broken * (0.6 + 0.4 * scatter(i, 5)),
        z: s.h.z + Math.cos(a) * d,
        yaw: a + broken * 0.12 * scatter(i, 2),
        pitch: broken * (i % 2 === 0 ? 1 : -1) * (0.17 + 0.07 * Math.abs(scatter(i, 1))),
        color: s.tint.lamp,
        glow: s.tint.on * Math.max(0.08, s.warn, left),
      });
    }
    if (s.since < 0 || s.since > HAZARD_LOOK.traceSteps) return;
    const flash = 1 - s.since / HAZARD_LOOK.traceSteps;
    for (let i = 0; i < 6; i++) this.arc(s, i, i, 2.6, this.burst(s, flash));
  }

  /** A ring that runs outwards at walking height; arrow heads show the direction before it starts. */
  private ring_beam(s: Scene): void {
    this.centre(s, 'projector', s.since >= 0 ? 1 : s.warn);
    if (s.warn > 0)
      for (let i = 0; i < 8; i++) {
        const yaw = (i * Math.PI) / 4;
        const out = 1.2 + (s.spec.radius - 1.9) * (s.f.calm ? 0.5 : s.warn);
        this.hardware.put('chevron', {
          x: s.h.x + Math.sin(yaw) * out,
          y: 0.05,
          z: s.h.z + Math.cos(yaw) * out,
          yaw,
          scale: 1.4,
          color: s.tint.lamp,
          glow: 1.6,
        });
      }
    if (s.since < 0) return;
    const r = (s.spec.radius * (s.since + 1)) / s.spec.activeSteps;
    const n = 36;
    const width = LATE_HAZARD_TUNING.ringHalfWidth;
    const half = Math.PI / n;
    for (let i = 0; i < n; i++) {
      const a = i * 2 * half;
      this.energy.put('beam', {
        x: s.h.x + Math.sin(a) * r - Math.cos(a) * (r + width) * Math.tan(half),
        y: 0.4,
        z: s.h.z + Math.cos(a) * r + Math.sin(a) * (r + width) * Math.tan(half),
        yaw: a + Math.PI / 2,
        // as long as the outer edge needs, so that no gap opens between two pieces
        scale: [width * 2, 0.8, 2 * (r + width) * Math.tan(half)],
        color: s.tint.lamp,
        glow: 1.4,
        core: s.tint.core,
      });
    }
  }

  /** Six discharges from the middle to the edge, three times; three electrodes count them down. */
  private synaptic_surge(s: Scene): void {
    const gap = Math.ceil(s.spec.activeSteps / LATE_HAZARD_TUNING.surgePulses);
    const pulse = s.since < 0 ? -1 : Math.floor(s.since / gap);
    const all = LATE_HAZARD_TUNING.surgePulses;
    const left = s.since >= 0 ? all - pulse : s.warn > 0 ? Math.ceil(s.warn * all) : 0;
    for (let i = 0; i < all; i++) {
      const a = (i * Math.PI * 2) / all;
      this.hardware.put('node', {
        x: s.h.x + Math.sin(a) * 0.34,
        y: 0,
        z: s.h.z + Math.cos(a) * 0.34,
        yaw: a,
        ...this.lampOf(s, i < left),
      });
    }
    const strength =
      s.since >= 0 ? 0.12 + 0.88 * (1 - (s.since - pulse * gap) / gap) ** 2 : s.warn > 0 ? 0.3 * s.warn : 0;
    if (strength === 0) return;
    const reach = s.since >= 0 ? s.spec.radius - 0.2 : 0.8 + (s.spec.radius - 1) * s.warn;
    for (let i = 0; i < 6; i++) this.arc(s, i, pulse + 1, reach, this.burst(s, strength));
  }

  /** Darkness runs from the middle to the edge; when it arrives, the power comes back all at once. */
  private power_cut(s: Scene): void {
    this.centre(s, 'projector', s.warn + s.trace);
    if (s.warn > 0) s.f.marks.tint(s.h.x, s.h.z, s.spec.radius * s.warn, OFF, 0.6);
    if (s.trace > 0)
      for (let i = 0; i < 6; i++) this.arc(s, i, s.h.cycle, s.spec.radius - 0.2, this.burst(s, s.trace));
  }

  /** Jagged discharge from the middle in direction `i` of six; `seed` changes its path. */
  private arc(s: Scene, i: number, seed: number, reach: number, alpha: number): void {
    const bends = 4;
    const yaw = (i * Math.PI) / 3 + 0.3;
    let [x, z] = [s.h.x, s.h.z];
    for (let k = 1; k <= bends; k++) {
      const d = (reach * k) / bends;
      const a = yaw + (k === bends ? 0 : (scatter(i * 7 + k, seed) * 0.5) / Math.sqrt(k));
      const nx = s.h.x + Math.sin(a) * d;
      const nz = s.h.z + Math.cos(a) * d;
      this.energy.put('beam', {
        x,
        y: 0.22,
        z,
        yaw: Math.atan2(nx - x, nz - z),
        scale: [0.09 + 0.12 * alpha, 0.12, Math.hypot(nx - x, nz - z)],
        color: s.tint.lamp,
        glow: 1.5,
        alpha,
        core: s.tint.core,
      });
      [x, z] = [nx, nz];
    }
  }

  dispose(): void {
    this.hardware.dispose();
    this.energy.dispose();
    this.group.removeFromParent();
  }
}

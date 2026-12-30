import { observeWorld } from '../../../../sim/observations';
/**
 * Draws the enemy, elite and boss abilities of Sector III from the frame snapshot:
 * wall columns, the triple beam and its emitters, death flares, mirror plates that turn shots away,
 * charged prisms, immunity shells, the devices of the elite affixes and the player's weak spot after
 * an ambush. Cloaks are part of the figure and live in `actors/cloak.ts`.
 */

import * as THREE from 'three/webgpu';
import { hexToWorld } from '../../../../sim/core';
import { ACT3_ENEMY_ROSTER } from '../../../../sim/enemies';
import type { Sector3Barrier, Sector3EnemyState } from '../../../../sim/systems';
import { TELEGRAPH } from '../fx-tuning';
import { type EnemyPose, enemyPose, type SectorEffects, type SectorFrame } from './frame';
import { HardwareBatch } from './hardwareBatch';
import { progressOf } from './marks';
import { PartBatch } from './partBatch';
import { buildDeviceSet, COLUMN_HEIGHT, EMITTER_HEIGHT, EMITTER_REACH, EMITTER_SUNK } from './parts/devices';
import { buildEnergyParts, type EnergyPart } from './parts/energy';
import {
  backTanks,
  beside,
  cloakRipple,
  DARK_LAMP,
  deathBlast,
  flankSlabs,
  immunityShell,
  mirrorPlates,
  pulseShards,
  pulseStage,
  STATUS_DEVICES,
  topOf,
  tripleMuzzle,
  weakSpot,
} from './status';

const PARTS = ['column', 'emitter', 'prism', ...STATUS_DEVICES] as const;
type Part = (typeof PARTS)[number];

const BARRIER = ACT3_ENEMY_ROSTER.monolith_warden.mechanic;
const BARRIER_STEPS = BARRIER.kind === 'monolith_barrier' ? BARRIER.barrierDurationSteps : 240;

export const SECTOR3_LOOK = {
  /** Steps in which the columns rise, and the last steps in which they sink to say "over soon". */
  riseSteps: 10,
  sinkSteps: 45,
  /** Height share at which a sinking column still stands: it blocks until the very end. */
  sunk: 0.45,
  /** Steps in which the shot of the triple beam fades. Only its first step hurts. */
  beamFadeSteps: 14,
  /** The beam itself is the flash; the floor below it only glows. */
  laneFlash: 0.35,
  /** Opacity of the shot with reduced flashing. */
  calmBeam: 0.45,
} as const;

const PALE = 0xbfe9ff;
const CHROME = 0xeaf6ff;
const PRISM = 0x18e0d0;
const VIOLET = 0xa98bff;
const HOT = 0xff6a2a;
const BEAM = 0x63c8ff;

/** Share of its full height a wall column stands at. */
export function columnRise(remainingSteps: number, alpha = 0): number {
  const left = Math.max(0, remainingSteps - alpha);
  const up = Math.min(1, (BARRIER_STEPS - left) / SECTOR3_LOOK.riseSteps);
  const down = Math.min(1, left / SECTOR3_LOOK.sinkSteps);
  return Math.max(0.05, up * (SECTOR3_LOOK.sunk + (1 - SECTOR3_LOOK.sunk) * down));
}

export class Sector3Effects implements SectorEffects {
  readonly group = new THREE.Group();
  readonly hardware: HardwareBatch<Part>;
  readonly energy: PartBatch<EnergyPart>;

  constructor(metal: THREE.Material, glass: THREE.Material, compact = false) {
    this.group.name = 'sector3_effects';
    this.hardware = new HardwareBatch('sector3_hardware', buildDeviceSet(PARTS, compact), metal, {
      largeAt: compact ? 48 : undefined,
      small: 200,
      large: 48,
    });
    // Below the floor marks (render order 10), so an attack marker is never covered.
    this.energy = new PartBatch('sector3_energy', buildEnergyParts(), glass, 48, 9);
    this.group.add(this.hardware.group, this.energy.mesh);
  }

  update(f: SectorFrame): void {
    this.hardware.begin();
    this.energy.begin();
    const s = observeWorld(f.sim).effects.gallery;
    if (s) {
      for (const b of s.barriers) this.wall(f, b);
      for (const b of s.flares)
        deathBlast(f, this.hardware, b, progressOf(b.steps - f.alpha, b.warnSteps), HOT);
      for (const [e, st] of s.enemies) this.enemy(f, e, st);
      if (s.vulnerabilitySteps > 0) weakSpot(f, this.hardware, HOT);
    }
    this.hardware.end();
    this.energy.end();
  }

  /** One column per closed floor cell: what is drawn is exactly what is blocked. */
  private wall(f: SectorFrame, b: Sector3Barrier): void {
    const rise = columnRise(b.remainingSteps, f.alpha);
    const ending = b.remainingSteps < SECTOR3_LOOK.sinkSteps;
    for (const cell of b.cells) {
      const p = hexToWorld(cell % f.sim.nav.w, Math.floor(cell / f.sim.nav.w));
      this.hardware.put('column', {
        ...p,
        y: (rise - 1) * COLUMN_HEIGHT,
        color: ending ? HOT : PALE,
        glow: 1.3,
      });
    }
  }

  private enemy(f: SectorFrame, e: number, st: Sector3EnemyState): void {
    const pose = enemyPose(f, e);
    if (!pose) return;
    if (st.beam) this.tripleBeam(f, st.beam);
    const pulse = pulseStage(st.affix, f.tick);
    if (st.immuneSteps > 0 || pulse === 2) immunityShell(f, this.energy, pose, CHROME);
    if (st.cloaked) {
      cloakRipple(f, pose, PALE);
      return;
    }
    if (st.archetype === 'refractive_sentinel') mirrorPlates(this.hardware, pose, 0.22, PALE, 0.45);
    if (st.archetype === 'prism_caster') {
      const ready = st.refractCooldown === 0;
      this.hardware.put('prism', {
        x: pose.x,
        y: pose.middle + 0.62,
        z: pose.z,
        yaw: f.calm || !ready ? 0 : f.time * 1.4,
        color: ready ? PRISM : 0x31424a,
        glow: ready ? 1.5 : DARK_LAMP,
      });
    }
    if (st.affix) this.affix(f, st, pose, pulse);
  }

  private affix(f: SectorFrame, st: Sector3EnemyState, pose: EnemyPose, pulse: number): void {
    const a = st.affix;
    if (!a) return;
    if (a.ailment) f.marks.areaRim(pose.x, pose.z, a.ailment.proximityRange, f.player);
    switch (a.id) {
      case 'prism_shielded':
        pulseShards(f, this.hardware, pose, pulse, PRISM);
        break;
      case 'refractive_mirror':
        mirrorPlates(this.hardware, pose, 0.45, PALE, 1.6);
        break;
      case 'chromatic_split':
        tripleMuzzle(this.hardware, pose, VIOLET, 1.6);
        break;
      case 'optic_mirage':
        this.hardware.put('prism', { ...beside(pose, 0, 0), y: topOf(pose) + 0.35, color: PALE, glow: 1.4 });
        break;
      case 'ultraviolet_flare':
        backTanks(this.hardware, pose, HOT);
        break;
      case 'monolith_bastion':
        // Lit while the wall is ready.
        flankSlabs(this.hardware, pose, PALE, st.barrierCooldown === 0 ? 1.6 : DARK_LAMP);
        break;
    }
  }

  private tripleBeam(f: SectorFrame, beam: NonNullable<Sector3EnemyState['beam']>): void {
    if (beam.stage !== 'telegraph' && beam.stage !== 'firing') return;
    const dx = beam.focusX - beam.originX;
    const dz = beam.focusY - beam.originY;
    const len = Math.hypot(dx, dz);
    const axisX = len > 1e-6 ? dx / len : 1;
    const axisZ = len > 1e-6 ? dz / len : 0;
    const elapsed = beam.elapsedSteps + f.alpha;
    const warn = Math.min(1, elapsed / beam.telegraphSteps);
    const since = beam.stage === 'firing' ? elapsed - beam.telegraphSteps : -1;
    const shot = since < 0 ? 0 : Math.max(0, 1 - since / SECTOR3_LOOK.beamFadeSteps);
    for (const slot of [-1, 0, 1]) {
      const x = beam.originX - axisZ * slot * beam.emitterSpanMeters;
      const z = beam.originY + axisX * slot * beam.emitterSpanMeters;
      const yaw = Math.atan2(beam.focusX - x, beam.focusY - z);
      if (since < TELEGRAPH.flashSteps)
        f.marks.attackLane(
          x,
          z,
          yaw,
          beam.rangeMeters,
          beam.beamWidthMeters,
          warn,
          f.calm ? 0 : shot * SECTOR3_LOOK.laneFlash,
        );
      // The emitters come out of the floor in the first quarter of a second.
      const up = Math.min(1, elapsed / 15);
      this.hardware.put('emitter', {
        x,
        y: (up - 1) * 1.2 - EMITTER_SUNK,
        z,
        yaw,
        scale: 1.2,
        color: shot > 0 ? CHROME : HOT,
        glow: 0.6 + 2.4 * warn,
      });
      if (shot > 0)
        this.energy.put('beam', {
          x: x + Math.sin(yaw) * EMITTER_REACH * 1.2,
          y: EMITTER_HEIGHT * 1.2 - EMITTER_SUNK,
          z: z + Math.cos(yaw) * EMITTER_REACH * 1.2,
          yaw,
          scale: [0.55 * shot, 0.55 * shot, beam.rangeMeters],
          color: BEAM,
          glow: f.calm ? 1 : 1.3,
          alpha: f.calm ? SECTOR3_LOOK.calmBeam : 0.95,
          core: f.calm ? 0 : 1,
        });
    }
  }

  dispose(): void {
    this.hardware.dispose();
    this.energy.dispose();
    this.group.removeFromParent();
  }
}

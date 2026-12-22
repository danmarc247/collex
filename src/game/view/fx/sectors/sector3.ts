/**
 * Draws the enemy, elite and boss abilities of Sector III from `readSector3Behaviours`:
 * wall columns, the triple beam and its emitters, death flares, mirror plates that turn shots away,
 * charged prisms, immunity shells, the devices of the elite affixes and the player's weak spot after
 * an ambush. Cloaks are part of the figure and live in `actors/cloak.ts`.
 */
import type { Entity } from 'koota';
import * as THREE from 'three/webgpu';
import { ACT3_ENEMY_ROSTER, isAct3PrismShieldPulseActive } from '../../../../sim/enemies/act3GalleryRoster';
import { hexToWorld } from '../../../../sim/hex';
import {
  readSector3Behaviours,
  SECTOR3_BEHAVIOUR,
  type Sector3Barrier,
  type Sector3EnemyState,
} from '../../../../sim/systems/sector3Behaviours';
import { TELEGRAPH } from '../fx-tuning';
import { type EnemyPose, enemyPose, type SectorEffects, type SectorFrame } from './frame';
import { progressOf } from './marks';
import { PartBatch } from './partBatch';
import { buildEnergyParts, type EnergyPart } from './parts/energy';
import {
  buildSector3Hardware,
  COLUMN_HEIGHT,
  EMITTER_HEIGHT,
  EMITTER_REACH,
  type Sector3Part,
} from './parts/sector3Hardware';

const BARRIER = ACT3_ENEMY_ROSTER.monolith_warden.mechanic;
const BARRIER_STEPS = BARRIER.kind === 'monolith_barrier' ? BARRIER.barrierDurationSteps : 240;

export const SECTOR3_LOOK = {
  /** Steps in which the columns rise, and the last steps in which they sink to say "over soon". */
  riseSteps: 10,
  sinkSteps: 45,
  /** Height share at which a sinking column still stands: it blocks until the very end. */
  sunk: 0.45,
  /** Steps before an immunity pulse in which the shards close in. */
  pulseWarnSteps: 40,
  /** Steps in which the shot of the triple beam fades. Only its first step hurts. */
  beamFadeSteps: 14,
  /** Time one ring takes to run away from a cloaked enemy. */
  rippleSeconds: 1.1,
} as const;

const PALE = 0xbfe9ff;
const CHROME = 0xeaf6ff;
const PRISM = 0x18e0d0;
const VIOLET = 0xa98bff;
const HOT = 0xff6a2a;
const DARK_LAMP = 0.12;

/** Share of its full height a wall column stands at. */
export function columnRise(remainingSteps: number, alpha = 0): number {
  const left = Math.max(0, remainingSteps - alpha);
  const up = Math.min(1, (BARRIER_STEPS - left) / SECTOR3_LOOK.riseSteps);
  const down = Math.min(1, left / SECTOR3_LOOK.sinkSteps);
  return Math.max(0.05, up * (SECTOR3_LOOK.sunk + (1 - SECTOR3_LOOK.sunk) * down));
}

/** 0 when no pulse is near, up to 1 when it starts, 2 while it protects. */
export function pulseStage(st: Pick<Sector3EnemyState, 'affix'>, tick: number): number {
  const a = st.affix;
  if (!a || a.pulseCycleSteps <= 0) return 0;
  if (isAct3PrismShieldPulseActive(a, tick)) return 2;
  const left = a.pulseCycleSteps - (tick % a.pulseCycleSteps);
  return Math.max(0, 1 - left / SECTOR3_LOOK.pulseWarnSteps);
}

export class Sector3Effects implements SectorEffects {
  readonly group = new THREE.Group();
  readonly hardware: PartBatch<Sector3Part>;
  readonly energy: PartBatch<EnergyPart>;

  constructor(metal: THREE.Material, glass: THREE.Material) {
    this.group.name = 'sector3_effects';
    this.hardware = new PartBatch('sector3_hardware', buildSector3Hardware(), metal, 160);
    // Below the floor marks (render order 10), so an attack marker is never covered.
    this.energy = new PartBatch('sector3_energy', buildEnergyParts(), glass, 48, 9);
    this.group.add(this.hardware.mesh, this.energy.mesh);
  }

  update(f: SectorFrame): void {
    this.hardware.begin();
    this.energy.begin();
    const s = readSector3Behaviours(f.sim);
    if (s) {
      for (const b of s.barriers) this.wall(f, b);
      for (const flare of s.flares) {
        const p = progressOf(flare.steps - f.alpha, SECTOR3_BEHAVIOUR.flareFuseSteps);
        f.marks.attackCircle(flare.x, flare.z, flare.radius, p);
        this.hardware.put('canister', { ...flare, y: 0, scale: 1.5, color: HOT, glow: 1 + 2.5 * p });
      }
      for (const [e, st] of s.enemies) this.enemy(f, e, st);
      if (s.vulnerabilitySteps > 0) this.weakSpot(f);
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

  private enemy(f: SectorFrame, e: Entity, st: Sector3EnemyState): void {
    const pose = enemyPose(f, e);
    if (!pose) return;
    if (st.beam) this.tripleBeam(f, st.beam);
    const pulse = pulseStage(st, f.tick);
    if (st.immuneSteps > 0 || pulse === 2) {
      const r = Math.max(0.95, pose.radius * 1.9);
      this.energy.put('shell', {
        x: pose.x,
        y: pose.middle,
        z: pose.z,
        yaw: f.calm ? 0 : f.time * 0.6,
        scale: [r, Math.max(r, pose.height * 0.68), r],
        color: CHROME,
        glow: 1.1,
      });
    }
    if (st.cloaked) {
      // Steps of an unseen enemy: a faint ring runs outwards from it.
      const run = f.calm ? 0.6 : (f.time / SECTOR3_LOOK.rippleSeconds) % 1;
      f.marks.ring(pose.x, pose.z, 0.3 + 0.8 * run, PALE, 0.45 * (1 - run * 0.8));
      return;
    }
    if (st.archetype === 'refractive_sentinel') this.mirror(pose, 0.22, 0.45);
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

  /** The plates turn away every shot that comes in over them. */
  private mirror(pose: EnemyPose, gap: number, glow: number): void {
    const r = pose.radius + gap;
    this.hardware.put('mirror', {
      x: pose.x,
      y: 0,
      z: pose.z,
      yaw: pose.yaw,
      scale: [r, pose.height * 0.62 * (pose.elite ? 1.4 : 1), r],
      color: PALE,
      glow,
    });
  }

  private affix(f: SectorFrame, st: Sector3EnemyState, pose: EnemyPose, pulse: number): void {
    const a = st.affix;
    if (!a) return;
    if (a.ailment) f.marks.areaRim(pose.x, pose.z, a.ailment.proximityRange, f.player);
    const size = pose.elite ? 1.35 : 1;
    const top = pose.middle + (pose.height / 2) * size;
    /** Places a part beside the enemy, turned with it. */
    const beside = (right: number, front: number) => ({
      x: pose.x + Math.cos(pose.yaw) * right + Math.sin(pose.yaw) * front,
      z: pose.z - Math.sin(pose.yaw) * right + Math.cos(pose.yaw) * front,
      yaw: pose.yaw,
    });
    switch (a.id) {
      case 'prism_shielded': {
        // Three shards circle the elite and close in shortly before nothing hurts it.
        const near = Math.min(1, pulse);
        const r = pose.radius + 0.75 - 0.5 * near;
        for (let i = 0; i < 3; i++) {
          const angle = (i * Math.PI * 2) / 3 + (f.calm ? 0 : f.time * 0.9);
          this.hardware.put('shard', {
            x: pose.x + Math.sin(angle) * r,
            y: pose.middle + 0.15,
            z: pose.z + Math.cos(angle) * r,
            yaw: angle,
            scale: 1.25,
            color: PRISM,
            glow: 0.8 + 1.7 * near,
          });
        }
        break;
      }
      case 'refractive_mirror':
        this.mirror(pose, 0.45, 1.6);
        break;
      case 'chromatic_split':
        // Three muzzles for three bolts.
        for (const slot of [-1, 0, 1])
          this.hardware.put('shard', {
            ...beside(slot * 0.26 * size, -0.1),
            y: top + 0.12 - Math.abs(slot) * 0.1,
            pitch: 0.5,
            scale: 1.1,
            color: VIOLET,
            glow: 1.6,
          });
        break;
      case 'optic_mirage':
        this.hardware.put('prism', { ...beside(0, 0), y: top + 0.35, color: PALE, glow: 1.4 });
        break;
      case 'ultraviolet_flare':
        for (const side of [-1, 1])
          this.hardware.put('canister', {
            ...beside(side * 0.2 * size, -(pose.radius + 0.12)),
            y: pose.middle,
            scale: size,
            color: HOT,
            glow: 2.2,
          });
        break;
      case 'monolith_bastion':
        for (const side of [-1, 1])
          this.hardware.put('slab', {
            ...beside(side * (pose.radius + 0.22) * 1.1, 0),
            y: pose.middle - 0.35,
            scale: size,
            color: PALE,
            glow: st.barrierCooldown === 0 ? 1.6 : DARK_LAMP,
          });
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
        f.marks.attackLane(x, z, yaw, beam.rangeMeters, beam.beamWidthMeters, warn, shot);
      // The emitters come out of the floor in the first quarter of a second.
      const up = Math.min(1, elapsed / 15);
      this.hardware.put('emitter', {
        x,
        y: (up - 1) * 1.2,
        z,
        yaw,
        scale: 1.2,
        color: shot > 0 ? CHROME : HOT,
        glow: 0.6 + 2.4 * warn,
      });
      if (shot > 0)
        this.energy.put('beam', {
          x: x + Math.sin(yaw) * EMITTER_REACH * 1.2,
          y: EMITTER_HEIGHT * 1.2,
          z: z + Math.cos(yaw) * EMITTER_REACH * 1.2,
          yaw,
          scale: [0.55 * shot, 0.55 * shot, beam.rangeMeters],
          color: CHROME,
          glow: 1.4,
          alpha: 0.95,
          core: 1,
        });
    }
  }

  /** Three arrow heads around the player's feet point inwards while they take more damage. */
  private weakSpot(f: SectorFrame): void {
    if (!f.player) return;
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3 + (f.calm ? 0 : f.time * 0.7);
      this.hardware.put('chevron', {
        x: f.player.x + Math.sin(angle) * 0.85,
        y: 0.04,
        z: f.player.z + Math.cos(angle) * 0.85,
        yaw: angle + Math.PI,
        scale: 1.2,
        color: HOT,
        glow: 2,
      });
    }
  }

  dispose(): void {
    this.hardware.dispose();
    this.energy.dispose();
    this.group.removeFromParent();
  }
}

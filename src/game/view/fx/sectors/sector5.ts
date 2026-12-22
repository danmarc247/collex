/**
 * Draws the enemy and elite abilities of Sector V from `readSector5Behaviours`: the weaver's tether,
 * the hound's landing and its slow field, the arbiter's shield and barrage, the anomaly stacks on the
 * player and the devices of the elite affixes.
 */
import type { Entity } from 'koota';
import * as THREE from 'three/webgpu';
import {
  ACT5_ENEMY_ROSTER,
  ACT5_TEMPORAL_DISTORTION_DURATION_STEPS,
} from '../../../../sim/enemies/act5CollapseRoster';
import {
  readSector5Behaviours,
  SECTOR5_BEHAVIOUR,
  type Sector5Behaviours,
  type Sector5EnemyState,
} from '../../../../sim/systems/sector5Behaviours';
import { Afterglow } from './afterglow';
import { type EnemyPose, enemyPose, type SectorEffects, type SectorFrame } from './frame';
import { HardwareBatch } from './hardwareBatch';
import { progressOf } from './marks';
import { PartBatch } from './partBatch';
import { buildDevices } from './parts/devices';
import { buildEnergyParts, type EnergyPart } from './parts/energy';
import {
  backTanks,
  beside,
  deathBlast,
  STATUS_DEVICES,
  shieldPlates,
  shieldQuarters,
  sizeOf,
  topOf,
} from './status';

const PARTS = ['plate', 'anchor', 'coil', ...STATUS_DEVICES] as const;
type Part = (typeof PARTS)[number];

const WEAVER = ACT5_ENEMY_ROSTER.synaptic_weaver;
const HOUND = ACT5_ENEMY_ROSTER.void_fracture_hound;
const ARBITER = ACT5_ENEMY_ROSTER.astrolabe_arbiter;
if (WEAVER.mechanic.kind !== 'synaptic_tether' || ARBITER.mechanic.kind !== 'astrolabe_aegis')
  throw new Error('Act V roster');
const TETHER_RANGE = WEAVER.mechanic.tetherRangeMeters;
const BOLTS = ARBITER.mechanic.barrageProjectileCount;
const POUNCE_STEPS = HOUND.telegraphSteps + SECTOR5_BEHAVIOUR.leapSteps;

export const SECTOR5_LOOK = {
  /** Seconds a tether stays visible after it has struck. */
  tetherSeconds: 0.16,
  /** Length of the lanes that show where the bolts of a barrage leave. */
  barrageLane: 5,
} as const;

const TEAL = 0x18e0d0;
const VIOLET = 0xa98bff;
const PALE = 0xe6dcff;
const HOT = 0xff6a2a;

export class Sector5Effects implements SectorEffects {
  readonly group = new THREE.Group();
  readonly hardware: HardwareBatch<Part>;
  readonly energy: PartBatch<EnergyPart>;
  private readonly aims = new Map<Entity, { x: number; z: number }>();
  private readonly tethers = new Afterglow<{ x: number; z: number; y: number; yaw: number }>(
    SECTOR5_LOOK.tetherSeconds,
  );

  constructor(metal: THREE.Material, glass: THREE.Material) {
    this.group.name = 'sector5_effects';
    this.hardware = new HardwareBatch('sector5_hardware', buildDevices(...PARTS), metal, {
      small: 240,
      large: 60,
    });
    this.energy = new PartBatch('sector5_energy', buildEnergyParts(), glass, 48, 9);
    this.group.add(this.hardware.group, this.energy.mesh);
  }

  update(f: SectorFrame): void {
    this.hardware.begin();
    this.energy.begin();
    const s = readSector5Behaviours(f.sim);
    if (s) {
      this.fields(f, s);
      for (const b of s.blasts)
        deathBlast(
          f,
          this.hardware,
          b,
          progressOf(b.steps - f.alpha, SECTOR5_BEHAVIOUR.deathBlastSteps),
          HOT,
        );
      for (const [e, st] of s.enemies) this.enemy(f, e, st);
      this.tethers.each(f.time, (t, age) => {
        this.energy.put('beam', {
          ...t,
          pitch: Math.atan2(t.y - 0.9, TETHER_RANGE),
          scale: [0.3 * (1 - age), 0.3 * (1 - age), TETHER_RANGE],
          color: VIOLET,
          glow: f.calm ? 1 : 1.6,
          alpha: f.calm ? 0.5 : 1,
          core: f.calm ? 0 : 1,
        });
      });
      this.anomaly(f, s);
    } else {
      this.aims.clear();
      this.tethers.clear();
    }
    this.hardware.end();
    this.energy.end();
  }

  private enemy(f: SectorFrame, e: Entity, st: Sector5EnemyState): void {
    const pose = enemyPose(f, e);
    if (!pose) {
      this.aims.delete(e);
      return;
    }
    this.tether(f, e, st, pose);
    if (st.pounce) this.pounce(f, pose, st.pounce);
    if (st.barrageIn > 0) this.barrage(f, st, pose);
    // Hot lamps: breaking this shield is answered with a barrage.
    const answers =
      st.barrageArmed && (st.archetype === 'astrolabe_arbiter' || st.affix?.id === 'astrolabe_bastion');
    shieldPlates(
      this.hardware,
      pose,
      shieldQuarters(st.shield, st.shieldMax),
      0.4,
      answers ? HOT : TEAL,
      1.5,
    );
    if (st.affix) this.affix(f, st, pose);
  }

  private tether(f: SectorFrame, e: Entity, st: Sector5EnemyState, pose: EnemyPose): void {
    if (st.tether) {
      this.aims.set(e, { x: st.tether.x, z: st.tether.z });
      const yaw = Math.atan2(st.tether.x - pose.x, st.tether.z - pose.z);
      const p = progressOf(st.tether.steps - f.alpha, WEAVER.telegraphSteps);
      f.marks.attackLane(pose.x, pose.z, yaw, TETHER_RANGE, SECTOR5_BEHAVIOUR.tetherHalfWidth * 2, p);
      return;
    }
    const aim = this.aims.get(e);
    if (!aim) return;
    this.aims.delete(e);
    // A tether that was broken off leaves a longer cooldown.
    if (st.cooldown > WEAVER.attackCooldown) return;
    const yaw = Math.atan2(aim.x - pose.x, aim.z - pose.z);
    this.tethers.add(e, f.time, { x: pose.x, z: pose.z, y: pose.middle, yaw });
  }

  /** The circle of the landing and arrow heads from the hound to it. */
  private pounce(f: SectorFrame, pose: EnemyPose, aim: { steps: number; x: number; z: number }): void {
    f.marks.attackCircle(
      aim.x,
      aim.z,
      SECTOR5_BEHAVIOUR.pounceRadius,
      progressOf(aim.steps - f.alpha, POUNCE_STEPS),
    );
    const dx = aim.x - pose.x;
    const dz = aim.z - pose.z;
    if (Math.hypot(dx, dz) < 1.6) return;
    for (const t of [0.3, 0.5, 0.7])
      this.hardware.put('chevron', {
        x: pose.x + dx * t,
        y: 0.05,
        z: pose.z + dz * t,
        yaw: Math.atan2(dx, dz),
        scale: 1.3,
        color: HOT,
        glow: 1.4,
      });
  }

  /** One lane per bolt, aimed as the bolts will be: the first at the player. */
  private barrage(f: SectorFrame, st: Sector5EnemyState, pose: EnemyPose): void {
    const p = progressOf(st.barrageIn - f.alpha, SECTOR5_BEHAVIOUR.barrageTelegraphSteps);
    const first = f.player ? Math.atan2(f.player.x - pose.x, f.player.z - pose.z) : 0;
    for (let i = 0; i < BOLTS; i++)
      f.marks.attackLane(
        pose.x,
        pose.z,
        first + (i * Math.PI * 2) / BOLTS,
        SECTOR5_LOOK.barrageLane,
        ARBITER.projectileRadius * 2,
        p,
      );
  }

  /** Rings that close in on an anchor while the field slows whoever stands in it. */
  private fields(f: SectorFrame, s: Sector5Behaviours): void {
    for (const field of s.fields) {
      const left = Math.max(0, field.remainingSteps - f.alpha) / ACT5_TEMPORAL_DISTORTION_DURATION_STEPS;
      f.marks.ring(field.x, field.y, field.radiusMeters, VIOLET, 0.9);
      const flow = f.calm ? 0.5 : (f.time * 0.9) % 1;
      for (const k of [0, 1])
        f.marks.ring(field.x, field.y, field.radiusMeters * (1 - (k + flow) / 2), VIOLET, 0.45);
      this.hardware.put('anchor', {
        x: field.x,
        y: -0.5 * (1 - Math.min(1, left * 6)),
        z: field.y,
        color: VIOLET,
        glow: 0.6 + 1.8 * left,
      });
    }
  }

  /** One shard per stack circles the player; they sink while the stacks run out. */
  private anomaly(f: SectorFrame, s: Sector5Behaviours): void {
    if (!f.player) return;
    const fade = Math.min(1, s.anomalyFade / 60);
    for (let i = 0; i < s.anomalyStacks; i++) {
      const a = (i * Math.PI * 2) / Math.max(3, s.anomalyStacks) + (f.calm ? 0 : f.time * 1.1);
      this.hardware.put('shard', {
        x: f.player.x + Math.sin(a) * 0.7,
        y: 0.25 + 0.75 * fade,
        z: f.player.z + Math.cos(a) * 0.7,
        yaw: a,
        color: VIOLET,
        glow: 2,
      });
    }
  }

  private affix(f: SectorFrame, st: Sector5EnemyState, pose: EnemyPose): void {
    const a = st.affix;
    if (!a) return;
    if (a.ailment) f.marks.areaRim(pose.x, pose.z, a.ailment.proximityRange, f.player);
    const size = sizeOf(pose);
    const top = topOf(pose);
    switch (a.id) {
      case 'paradox_tethered':
        this.hardware.put('coil', {
          ...beside(pose, 0, -0.1),
          y: top + 0.2,
          scale: size,
          color: VIOLET,
          glow: 2,
        });
        break;
      case 'temporal_fracture':
        this.hardware.put('anchor', {
          ...beside(pose, 0, -(pose.radius + 0.1)),
          y: pose.middle,
          scale: size,
          color: VIOLET,
          glow: 1.8,
        });
        break;
      case 'void_echo':
        for (const side of [-1, 1])
          this.hardware.put('shard', {
            ...beside(pose, side * 0.34 * size, 0),
            y: top - 0.1,
            scale: 1.3,
            color: PALE,
            glow: 1.6,
          });
        break;
      case 'synaptic_overload':
      case 'collapse_catalyst':
        backTanks(this.hardware, pose, HOT);
        break;
      case 'astrolabe_bastion':
        // Its shield plates say it.
        break;
    }
  }

  dispose(): void {
    this.hardware.dispose();
    this.energy.dispose();
    this.group.removeFromParent();
  }
}

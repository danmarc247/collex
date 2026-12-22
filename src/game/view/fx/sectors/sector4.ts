/**
 * Draws the enemy, elite and boss abilities of Sector IV from `readSector4Behaviours`: freezing
 * pulses, energy drains, the ice on a chilled player, floor charges and turning beams of the bosses,
 * shields and the devices of the elite affixes. The floors here are white, so the energy is dark and
 * covers the floor instead of glowing on it.
 */
import type { Entity } from 'koota';
import * as THREE from 'three/webgpu';
import { ACT4_ENEMY_ROSTER } from '../../../../sim/enemies/act4BleachRoster';
import type { Volley } from '../../../../sim/systems/draftingVolley';
import {
  readSector4Behaviours,
  SECTOR4_BEHAVIOUR,
  type Sector4Behaviours,
  type Sector4EnemyState,
} from '../../../../sim/systems/sector4Behaviours';
import { toWorld } from '../../../../sim/systems/sectorBehaviourKit';
import { Afterglow } from './afterglow';
import { type EnemyPose, enemyPose, type SectorEffects, type SectorFrame } from './frame';
import { HardwareBatch } from './hardwareBatch';
import { progressOf } from './marks';
import { PartBatch } from './partBatch';
import { buildDevices, EMITTER_HEIGHT } from './parts/devices';
import { buildEnergyParts, type EnergyPart } from './parts/energy';
import {
  backTanks,
  beside,
  cloakRipple,
  deathBlast,
  flankSlabs,
  immunityShell,
  mirrorPlates,
  pulseShards,
  pulseStage,
  STATUS_DEVICES,
  shieldPlates,
  shieldQuarters,
  topOf,
  tripleMuzzle,
  weakSpot,
} from './status';

const PARTS = ['emitter', 'dish', 'plate', 'front', 'ice', 'hatch', ...STATUS_DEVICES] as const;
type Part = (typeof PARTS)[number];

const CRYO = ACT4_ENEMY_ROSTER.cryo_lock_warden.mechanic;
const AUDIT = ACT4_ENEMY_ROSTER.monochrome_auditor.mechanic;
if (CRYO.kind !== 'cryo_lock_denial' || AUDIT.kind !== 'monochrome_audit') throw new Error('Act IV roster');
const DRONE = ACT4_ENEMY_ROSTER.drafting_drone;
const VOLLEY_SPREAD = DRONE.mechanic.kind === 'drafting_suppression' ? DRONE.mechanic.volleySpreadRad : 0;
const PULSE_RADIUS = CRYO.pulseRadiusMeters;
const DRAIN_RADIUS = AUDIT.drainAuraRadiusMeters;
/** Cooldown left when a pulse goes off; a pulse that was broken off has more. */
const PULSE_DONE = CRYO.pulseIntervalSteps - SECTOR4_BEHAVIOUR.pulseTelegraphSteps;

export const SECTOR4_LOOK = {
  /** How deep the emitters of the turning beams stand in the floor, so that a beam lies on its lane. */
  sweepSunk: 0.75,
  /** Seconds a freezing pulse takes to run out to its edge. */
  pulseSeconds: 0.18,
  /** Chill below this is not shown. */
  chillFrom: 8,
  iceSpikes: 6,
  frozenSpikes: 9,
  /** Room beside the floor a turning beam passes, in radians: half the beam's width at 8 m. */
  sweepMargin: 0.07,
} as const;

const INK = 0x18222e;
const FROST = 0x2f6f9f;
const LAMP = 0x2a8fe0;
/** Lamps lying open on a white floor: dark enough not to wash out. */
const DEEP = 0x0b4f96;
const HOT = 0xe0401c;

export class Sector4Effects implements SectorEffects {
  readonly group = new THREE.Group();
  readonly hardware: HardwareBatch<Part>;
  readonly energy: PartBatch<EnergyPart>;
  private readonly pulses = new Afterglow<{ x: number; z: number }>(SECTOR4_LOOK.pulseSeconds);
  private readonly pulsing = new Set<Entity>();

  constructor(metal: THREE.Material, glass: THREE.Material) {
    this.group.name = 'sector4_effects';
    this.hardware = new HardwareBatch('sector4_hardware', buildDevices(...PARTS), metal, {
      small: 240,
      large: 60,
    });
    this.energy = new PartBatch('sector4_energy', buildEnergyParts(), glass, 48, 9);
    this.group.add(this.hardware.group, this.energy.mesh);
  }

  update(f: SectorFrame): void {
    this.hardware.begin();
    this.energy.begin();
    const s = readSector4Behaviours(f.sim);
    if (s) {
      for (const b of s.blasts) {
        deathBlast(f, this.hardware, b, progressOf(b.steps - f.alpha, b.warnSteps), HOT);
      }
      for (const h of s.hazards) {
        const p = progressOf(h.steps - f.alpha, h.warnSteps);
        f.marks.attackCircle(h.x, h.z, h.radius, p);
        this.hardware.put('hatch', { x: h.x, y: 0, z: h.z, color: HOT, glow: 0.6 + 2.4 * p });
      }
      for (const [e, st] of s.enemies) this.enemy(f, s, e, st);
      this.pulses.each(f.time, (at, age) => {
        f.marks.ring(at.x, at.z, PULSE_RADIUS * age, FROST, 0.95);
      });
      this.ice(f, s);
      if (s.vulnerabilitySteps > 0) weakSpot(f, this.hardware, HOT);
    } else {
      this.pulses.clear();
      this.pulsing.clear();
    }
    this.hardware.end();
    this.energy.end();
  }

  private enemy(f: SectorFrame, s: Sector4Behaviours, e: Entity, st: Sector4EnemyState): void {
    const pose = enemyPose(f, e);
    if (!pose) {
      this.pulsing.delete(e);
      return;
    }
    if (st.sweep) this.sweep(f, st.sweep);
    const pulse = pulseStage(st.affix, f.tick);
    if (st.immuneSteps > 0 || pulse === 2) immunityShell(f, this.energy, pose, INK);
    if (st.cloaked) {
      cloakRipple(f, pose, INK);
      return;
    }
    const near = f.player ? Math.hypot(f.player.x - pose.x, f.player.z - pose.z) : Number.POSITIVE_INFINITY;
    if (st.archetype === 'cryo_lock_warden') this.warden(f, e, st, pose);
    if (st.archetype === 'monochrome_auditor') {
      shieldPlates(this.hardware, pose, shieldQuarters(st.shield, st.shieldMax), 0.35, LAMP, 1.2);
      f.marks.areaRim(pose.x, pose.z, DRAIN_RADIUS, f.player);
      if (s.draining && near <= DRAIN_RADIUS) this.drain(f, pose);
    }
    if (st.volley) {
      const p = progressOf(st.volley.steps - f.alpha, st.volley.warnSteps);
      tripleMuzzle(this.hardware, pose, HOT, 0.4 + 2.2 * p);
      this.volley(f, st.volley, p);
    }
    if (st.affix) this.affix(f, s, st, pose, pulse, near);
  }

  private warden(f: SectorFrame, e: Entity, st: Sector4EnemyState, pose: EnemyPose): void {
    if (st.shield > 0) {
      const r = pose.radius + 0.3;
      this.hardware.put('front', {
        x: pose.x,
        y: 0,
        z: pose.z,
        yaw: pose.yaw,
        scale: [r, pose.height * 0.55 * (pose.elite ? 1.4 : 1), r],
        color: LAMP,
        // The lamps show how much of the shield is left.
        glow: 0.3 + 1.7 * (st.shield / Math.max(1, st.shieldMax)),
      });
    }
    if (st.pulseIn > 0) {
      this.pulsing.add(e);
      const p = progressOf(st.pulseIn - f.alpha, SECTOR4_BEHAVIOUR.pulseTelegraphSteps);
      f.marks.attackCircle(pose.x, pose.z, PULSE_RADIUS, p);
    } else if (this.pulsing.delete(e) && st.cooldown <= PULSE_DONE) {
      this.pulses.add(e, f.time, { x: pose.x, z: pose.z });
    }
  }

  /** Arrow heads run from the player to the enemy: something is taken from the player. */
  private drain(f: SectorFrame, pose: EnemyPose): void {
    if (!f.player) return;
    const dx = pose.x - f.player.x;
    const dz = pose.z - f.player.z;
    const dist = Math.hypot(dx, dz);
    const n = Math.max(3, Math.min(8, Math.round(dist / 0.7)));
    const flow = f.calm ? 0 : (f.time * 2.2) % 1;
    for (let i = 0; i < n; i++) {
      const t = (i + flow) / n;
      this.hardware.put('chevron', {
        x: f.player.x + dx * t,
        y: 1 + (pose.middle - 1) * t,
        z: f.player.z + dz * t,
        yaw: Math.atan2(dx, dz),
        scale: 1.5,
        color: DEEP,
        glow: 0.8,
      });
    }
  }

  /** The cone that the bolts fly through; they were aimed when the warning began. */
  private volley(f: SectorFrame, v: Volley, progress: number): void {
    const from = v.bolts[0];
    if (!from) return;
    const angles = v.bolts.map((b) => b.angleRad);
    const [low, high] = [Math.min(...angles), Math.max(...angles)];
    const arc = high - low + VOLLEY_SPREAD;
    f.marks.attackSector(from.x, from.y, toWorld((low + high) / 2), DRONE.attackRange, arc, progress);
  }

  private affix(
    f: SectorFrame,
    s: Sector4Behaviours,
    st: Sector4EnemyState,
    pose: EnemyPose,
    pulse: number,
    near: number,
  ): void {
    const a = st.affix;
    if (!a) return;
    if (a.ailment) f.marks.areaRim(pose.x, pose.z, a.ailment.proximityRange, f.player);
    shieldPlates(this.hardware, pose, shieldQuarters(st.affixShield, st.affixShieldMax), 0.45, DEEP, 0.9);
    switch (a.id) {
      case 'refracted':
        mirrorPlates(this.hardware, pose, 0.42, LAMP, 1.4);
        tripleMuzzle(this.hardware, pose, LAMP, 1.2);
        break;
      case 'volatile':
        backTanks(this.hardware, pose, HOT);
        break;
      case 'reinforced':
        flankSlabs(this.hardware, pose, LAMP, 0.4);
        break;
      case 'silencing':
        this.hardware.put('dish', { ...beside(pose, 0, 0), y: topOf(pose) + 0.35, color: LAMP, glow: 1.6 });
        f.marks.areaRim(pose.x, pose.z, a.silenceAuraRadius, f.player);
        if (s.draining && near <= a.silenceAuraRadius) this.drain(f, pose);
        break;
      case 'overexposed':
        this.hardware.put('shard', {
          ...beside(pose, 0, 0),
          y: topOf(pose) + 0.3,
          scale: 1.8,
          color: HOT,
          glow: 2,
        });
        break;
      case 'bleached_stasis':
        pulseShards(f, this.hardware, pose, pulse, LAMP);
        break;
    }
  }

  /** Four beams that turn together: the lanes, the floor they will pass and the way they turn. */
  private sweep(f: SectorFrame, w: NonNullable<Sector4EnemyState['sweep']>): void {
    if (w.stage !== 'telegraph' && w.stage !== 'firing') return;
    const firing = w.stage === 'firing';
    const elapsed = w.elapsedSteps + f.alpha;
    const warn = Math.min(1, elapsed / w.telegraphSteps);
    const stepsLeft = firing ? w.telegraphSteps + w.activeSteps - 1 - w.elapsedSteps : w.activeSteps - 1;
    const left = Math.max(0, stepsLeft) * w.sweepRateRadPerStep;
    const up = Math.min(1, elapsed / 15);
    for (let i = 0; i < 4; i++) {
      const start = w.baseAngleRad + (i * Math.PI) / 2;
      const yaw = toWorld(start);
      if (left > 0)
        f.marks.sweepSector(
          w.originX,
          w.originY,
          toWorld(start + left / 2),
          w.rangeMeters,
          Math.abs(left) + SECTOR4_LOOK.sweepMargin * 2,
          warn,
        );
      f.marks.attackLane(w.originX, w.originY, yaw, w.rangeMeters, w.beamWidthMeters, warn);
      this.hardware.put('emitter', {
        x: w.originX + Math.sin(yaw) * 1.1,
        y: (up - 1) * 1.2 - SECTOR4_LOOK.sweepSunk,
        z: w.originY + Math.cos(yaw) * 1.1,
        yaw,
        scale: 1.1,
        color: HOT,
        glow: 0.6 + 2.4 * warn,
      });
      if (firing)
        this.energy.put('beam', {
          x: w.originX + Math.sin(yaw) * 1.5,
          y: EMITTER_HEIGHT * 1.1 - SECTOR4_LOOK.sweepSunk,
          z: w.originY + Math.cos(yaw) * 1.5,
          yaw,
          scale: [0.6, 0.6, w.rangeMeters - 1.5],
          color: HOT,
          glow: 1,
          alpha: f.calm ? 0.7 : 0.95,
          core: -1,
        });
      else
        for (const r of [4, 7.5, 11]) {
          const way = f.calm ? 0.5 : (f.time * 0.8) % 1;
          const a = toWorld(start + left * way);
          const turn = Math.sign(w.sweepRateRadPerStep);
          this.hardware.put('chevron', {
            x: w.originX + Math.sin(a) * r,
            y: 0.05,
            z: w.originY + Math.cos(a) * r,
            yaw: a - (turn * Math.PI) / 2,
            scale: 2.2,
            color: HOT,
            glow: 1.5,
          });
        }
    }
  }

  /** Ice around the player's feet grows with the chill; frozen, it closes and stands higher. */
  private ice(f: SectorFrame, s: Sector4Behaviours): void {
    if (!f.player) return;
    const frozen = s.frozenSteps > 0;
    if (!frozen && s.chill < SECTOR4_LOOK.chillFrom) return;
    const { iceSpikes, frozenSpikes } = SECTOR4_LOOK;
    const n = frozen ? frozenSpikes : Math.ceil((s.chill / 100) * iceSpikes);
    const grown = frozen ? 1.25 : 0.35 + 0.55 * (s.chill / 100);
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / (frozen ? frozenSpikes : iceSpikes);
      this.hardware.put('ice', {
        x: f.player.x + Math.sin(a) * 0.6,
        y: 0,
        z: f.player.z + Math.cos(a) * 0.6,
        yaw: a,
        pitch: frozen ? -0.18 : 0.2,
        scale: [1.1, grown * (i % 2 ? 0.8 : 1), 1.1],
        color: FROST,
        glow: 1,
      });
    }
  }

  dispose(): void {
    this.hardware.dispose();
    this.energy.dispose();
    this.group.removeFromParent();
  }
}

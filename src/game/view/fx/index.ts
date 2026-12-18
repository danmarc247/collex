/**
 * The combat effects layer: routes simulation events to particles, decals, trails and light
 * flashes, and draws projectiles and loot from the ECS. Everything is pooled and instanced:
 * two sprite batches, two decal batches, one beam mesh, up to five drop meshes, one canister mesh
 * and two or three point lights, whatever happens on screen.
 *
 * Owned by the actors view (createActorsView); survives level changes (clear() on `level`).
 */
import * as THREE from 'three/webgpu';
import type { Quality } from '../../../engine/quality';
import type { SimEvent } from '../../../sim/events';
import type { EnemyKind } from '../../../sim/level/schema';
import type { Sim } from '../../../sim/sim';
import { DecalBatch } from './decals';
import { Drops } from './drops';
import { BLEED, CAPACITY, PAINT_COLOR, PAL, SWING, TELEGRAPH } from './fx-tuning';
import { FlashLights } from './lights';
import { Particles } from './particles';
import { Projectiles } from './projectiles';
import { type CameraBasis, CosmeticRng } from './shared';
import { SpriteBatch } from './sprites';
import { Telegraphs } from './telegraphs';
import { Trails } from './trails';

/** What the effects need to know about actors (supplied by the actors view). */
export interface ActorLookup {
  /** World position of an entity's visual, false when unknown. */
  position(entity: number, out: { x: number; z: number }): boolean;
  /** Enemy kind of an entity (alive or corpse), null for the player or unknown. */
  kind(entity: number): EnemyKind | null;
  /** True while the entity can still strike (alive, winding up or striking). */
  canStrike(entity: number): boolean;
  player: { x: number; z: number; ok: boolean };
}

export class Fx {
  readonly group = new THREE.Group();
  readonly spritesAdd: SpriteBatch;
  readonly spritesAlpha: SpriteBatch;
  readonly decalsAlpha: DecalBatch;
  readonly decalsAdd: DecalBatch;
  readonly particles: Particles;
  readonly telegraphs = new Telegraphs();
  readonly trails = new Trails();
  readonly projectiles: Projectiles;
  readonly drops: Drops;
  readonly lights: FlashLights;
  private rng = new CosmeticRng(7);
  private countMul: number;
  private time = 0;
  /** Paint colour of the latest splat per position this frame (hit droplets match the floor). */
  private splatPaint = -1;
  private look: ActorLookup | null = null;
  private readonly cancelCheck = (ent: number): void => {
    if (this.look && !this.look.canStrike(ent)) this.telegraphs.cancel(ent, this.time);
  };
  private readonly onStrike = (x: number, z: number, range: number, arc: number): void => {
    if (arc >= Math.PI * 2 - 0.01) {
      this.trails.shock('slam', x, z, range, this.time);
      this.particles.burst('slamDust', x, 0.2, z, 0, -1, this.countMul);
    }
  };

  constructor(
    quality: Quality,
    propMaterial: THREE.Material,
    tintedMaterial: (t: THREE.InstancedBufferAttribute) => THREE.Material,
  ) {
    const cap = CAPACITY[quality.tier];
    this.group.name = 'fx';
    this.countMul = quality.tier === 'low' ? 0.6 : quality.tier === 'mid' ? 1 : 1.3;
    this.spritesAdd = new SpriteBatch(cap.sprites, true, 'add');
    this.spritesAlpha = new SpriteBatch(Math.round(cap.sprites * 0.6), false, 'alpha');
    this.decalsAlpha = new DecalBatch(cap.decals, false, 'alpha', TELEGRAPH.color, TELEGRAPH.stripe);
    this.decalsAdd = new DecalBatch(cap.decals, true, 'add');
    this.particles = new Particles(cap.particles, this.rng);
    this.projectiles = new Projectiles(propMaterial);
    this.drops = new Drops(tintedMaterial, 128, cap.beams);
    this.lights = new FlashLights(cap.lights);
    this.group.add(
      this.decalsAlpha.mesh,
      this.decalsAdd.mesh,
      this.spritesAlpha.mesh,
      this.spritesAdd.mesh,
      this.projectiles.canisters,
      this.drops.group,
      this.lights.group,
    );
  }

  /** Turns this frame's events into effects. `time` is FrameInfo.time. */
  onEvents(events: readonly SimEvent[], time: number, look: ActorLookup): void {
    const P = this.particles;
    const m = this.countMul;
    this.time = time;
    this.splatPaint = -1;
    for (const e of events) {
      switch (e.type) {
        case 'telegraph':
          this.telegraphs.add(e, time);
          break;
        case 'swing': {
          this.trails.swing(e.x, e.z, e.angle, e.arc, e.range, e.weapon, time);
          // Paint flecks flung off the ribbon, tangential to the arc.
          const col = SWING.color[e.weapon] ?? PAL.cyan;
          const arc = Math.min(Math.PI * 2, Math.max(0.3, e.arc));
          const reach = Math.max(0.8, e.range) * 0.92;
          for (let k = 0; k < SWING.flecks; k++) {
            const a = e.angle - arc / 2 + (arc * (k + 0.5)) / SWING.flecks;
            P.burst(
              'fleck',
              e.x + Math.sin(a) * reach,
              SWING.height,
              e.z + Math.cos(a) * reach,
              a + Math.PI / 2,
              col,
              m,
            );
          }
          break;
        }
        case 'shot': {
          const fx = e.x + Math.sin(e.angle) * 0.9;
          const fz = e.z + Math.cos(e.angle) * 0.9;
          P.burst('muzzle', fx, 1.15, fz, e.angle, -1, 1);
          P.burst('muzzleSparks', fx, 1.15, fz, e.angle, -1, m);
          P.burst('muzzleSmoke', fx, 1.15, fz, e.angle, -1, m);
          this.lights.flash('muzzle', fx, fz, time);
          break;
        }
        case 'splat': {
          this.splatPaint = PAINT_COLOR[e.paint] ?? PAL.crimson;
          if (e.streak > 0) P.burst('paint', e.x, 0.9, e.z, e.angle, this.splatPaint, m * 0.8);
          break;
        }
        case 'hit': {
          const kind = look.kind(e.target);
          let ang = 0;
          if (e.player) {
            ang = this.rng.next() * Math.PI * 2;
          } else if (look.player.ok) {
            ang = Math.atan2(e.x - look.player.x, e.z - look.player.z);
          }
          if (kind === 'drone') {
            P.burst('sparks', e.x, 1.6, e.z, ang, -1, m * (e.killed ? 1.6 : 0.8));
          } else {
            const col = e.player
              ? PAL.crimson
              : this.splatPaint >= 0
                ? this.splatPaint
                : kind
                  ? BLEED[kind]
                  : PAL.crimson;
            P.burst(e.killed ? 'paintKill' : 'paint', e.x, 1.0, e.z, ang, col, m * (e.crit ? 1.5 : 1));
            P.burst('impact', e.x, 1.05, e.z, ang, -1, m);
            P.burst('impactRing', e.x, 1.05, e.z, ang, col, 1);
            if (e.crit) P.burst('sparks', e.x, 1.1, e.z, ang, PAL.white, m * 0.5);
          }
          break;
        }
        case 'death': {
          if (e.kind === 'drone') {
            P.burst('sparks', e.x, 1.4, e.z, 0, -1, m * 1.5);
            P.burst('smoke', e.x, 1.2, e.z, 0, -1, m * 0.4);
            this.lights.flash('zap', e.x, e.z, time);
          }
          if (e.elite || e.kind === 'understudy') this.trails.shock('elite', e.x, e.z, 2, time);
          break;
        }
        case 'playerDeath':
          P.burst('paintKill', e.x, 1.0, e.z, 0, PAL.crimson, m * 1.5);
          this.trails.shock('elite', e.x, e.z, 2.5, time);
          break;
        case 'dodge':
          P.burst('dust', e.x, 0.15, e.z, e.angle + Math.PI, -1, m);
          P.burst('splash', e.x, 0.05, e.z, e.angle + Math.PI, -1, m);
          this.trails.shock('dodge', e.x, e.z, 1, time);
          break;
        case 'step':
          if (e.wet) {
            P.burst('splash', e.x, 0.04, e.z, 0, -1, m * 0.5);
            P.burst('ripple', e.x, 0.03, e.z, 0, -1, 1);
          }
          break;
        case 'foam':
          P.burst('foam', e.x, 0.3, e.z, 0, -1, m);
          break;
        case 'propBreak':
          P.burst('debris', e.x, 0.5, e.z, 0, -1, m);
          P.burst('dust', e.x, 0.3, e.z, 0, -1, m);
          break;
        case 'explosion':
          P.burst('fireball', e.x, 0.8, e.z, 0, -1, m);
          P.burst('sparks', e.x, 0.8, e.z, 0, PAL.amber, m * 1.5);
          P.burst('smoke', e.x, 0.8, e.z, 0, -1, m);
          this.trails.shock('explosion', e.x, e.z, e.radius, time);
          this.lights.flash('explosion', e.x, e.z, time);
          break;
        case 'static':
          P.burst('staticSparks', e.x, 1.0, e.z, 0, -1, m);
          this.trails.shock('static', e.x, e.z, e.radius, time);
          this.lights.flash('static', e.x, e.z, time);
          break;
        case 'drop':
          P.burst('glint', e.x, 0.4, e.z, 0, e.tier > 0 ? -1 : PAL.amber, m * 0.6);
          break;
        case 'pickup':
          P.burst('glint', e.x, 0.3, e.z, 0, -1, m * 0.8);
          break;
        case 'exitOpen':
          this.trails.shock('exit', e.x, e.z, 1, time);
          break;
        case 'level':
          this.clear();
          break;
        default:
          break;
      }
    }
    // Telegraphs of enemies that died or were staggered fade out early.
    this.look = look;
    this.telegraphs.forEachLive(this.cancelCheck, time);
  }

  update(sim: Sim, alpha: number, time: number, dt: number, cam: CameraBasis): void {
    this.time = time;
    this.spritesAdd.begin();
    this.spritesAlpha.begin();
    this.decalsAlpha.begin();
    this.decalsAdd.begin();
    this.telegraphs.update(time, this.decalsAlpha, this.onStrike);
    this.trails.update(time, this.decalsAdd);
    this.drops.update(sim, alpha, time, this.decalsAdd, this.spritesAdd, cam);
    this.projectiles.update(sim, alpha, time, cam, this.spritesAdd);
    this.particles.update(dt, cam, this.spritesAdd, this.spritesAlpha);
    this.lights.update(time);
    this.spritesAdd.end();
    this.spritesAlpha.end();
    this.decalsAlpha.end();
    this.decalsAdd.end();
  }

  clear(): void {
    this.particles.clear();
    this.telegraphs.clear();
    this.trails.clear();
    this.projectiles.clear();
    this.lights.clear();
  }

  dispose(): void {
    this.spritesAdd.dispose();
    this.spritesAlpha.dispose();
    this.decalsAlpha.dispose();
    this.decalsAdd.dispose();
    this.projectiles.dispose();
    this.drops.dispose();
    this.lights.dispose();
    this.group.removeFromParent();
  }
}

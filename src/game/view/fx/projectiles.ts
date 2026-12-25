/**
 * Projectiles from the ECS (Projectile + Position, optional Velocity), drawn as emissive streaks in
 * the additive sprite batch with short trails:
 * - zap:      jagged cyan bolt
 * - pellet:   short amber streaks
 * - round:    long thin white-cyan tracer, plus a dim afterimage line from the muzzle that lingers
 * - canister: a tumbling can (instanced mesh) on an arc, with an ochre trail
 * - slug:     fat white-amber streak
 * Rendering only reads; positions interpolate between steps by frame.alpha.
 */
import * as THREE from 'three/webgpu';
import { observeWorld } from '../../../sim/observations';
import { ENEMY } from '../../../sim/tuning';
import type { Sim } from '../../../sim/world/sim';
import type { ProjectileKind } from '../../../sim/world/traits';
import { ENEMY_WEAPONS } from '../actors/weapons';
import { PROJECTILE } from './fx-tuning';
import { type CameraBasis, hash01 } from './shared';
import { SHAPE, type SpriteBatch } from './sprites';

const MAX_TRACERS = 48;

interface Tracer {
  id: number;
  sx: number;
  sz: number;
  hx: number;
  hz: number;
  /** Time the projectile was last seen; the line lingers after it vanishes. */
  seen: number;
  alive: boolean;
}

function rgb(hex: number, out: THREE.Color): THREE.Color {
  return out.setHex(hex);
}

export class Projectiles {
  readonly canisters: THREE.InstancedMesh;
  private tracers: Tracer[] = [];
  private col = new THREE.Color();
  private mtx = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  count = 0;

  constructor(propMaterial: THREE.Material, capacity = 32) {
    const make = ENEMY_WEAPONS.heretic as () => THREE.BufferGeometry;
    const geo = make();
    geo.translate(0, -0.12, 0);
    this.canisters = new THREE.InstancedMesh(geo, propMaterial, capacity);
    this.canisters.name = 'fx_canisters';
    this.canisters.count = 0;
    this.canisters.frustumCulled = false;
    this.canisters.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < MAX_TRACERS; i++)
      this.tracers.push({ id: -1, sx: 0, sz: 0, hx: 0, hz: 0, seen: -1, alive: false });
  }

  update(sim: Sim, alpha: number, time: number, cam: CameraBasis, add: SpriteBatch): void {
    const snapshot = observeWorld(sim);
    let nCan = 0;
    for (const t of this.tracers) t.alive = false;
    const ents = snapshot.projectiles;
    this.count = ents.length;
    for (let k = 0; k < ents.length; k++) {
      const row = ents[k];
      if (!row) continue;
      const ent = row.id;
      const kind = (row.projectile.kind ?? 'zap') as ProjectileKind;
      const x1 = row.position.x ?? 0;
      const z1 = row.position.z ?? 0;
      const x0 = row.previous.x ?? x1;
      const z0 = row.previous.z ?? z1;
      const x = x0 + (x1 - x0) * alpha;
      const z = z0 + (z1 - z0) * alpha;
      let dx = row.velocity?.x ?? 0;
      let dz = row.velocity?.z ?? 0;
      if (Math.abs(dx) + Math.abs(dz) < 1e-5) {
        dx = x1 - x0;
        dz = z1 - z0;
      }
      const l = Math.hypot(dx, dz) || 1;
      dx /= l;
      dz /= l;
      const seed = hash01(ent);
      const y = PROJECTILE.height;
      switch (kind) {
        case 'zap': {
          const p = PROJECTILE.zap;
          rgb(p.color, this.col);
          add.streak(
            cam,
            x,
            y,
            z,
            dx,
            0,
            dz,
            p.len,
            p.width,
            this.col.r,
            this.col.g,
            this.col.b,
            1,
            SHAPE.bolt,
            seed,
            p.hot,
          );
          add.billboard(
            cam,
            x,
            y,
            z,
            0.45,
            0,
            this.col.r,
            this.col.g,
            this.col.b,
            0.9,
            SHAPE.dot,
            seed,
            p.hot,
          );
          break;
        }
        case 'pellet': {
          const p = PROJECTILE.pellet;
          rgb(p.color, this.col);
          add.streak(
            cam,
            x,
            y,
            z,
            dx,
            0,
            dz,
            p.len,
            p.width,
            this.col.r,
            this.col.g,
            this.col.b,
            1,
            SHAPE.streak,
            seed,
            p.hot,
          );
          break;
        }
        case 'slug': {
          const p = PROJECTILE.slug;
          rgb(p.color, this.col);
          add.streak(
            cam,
            x,
            y,
            z,
            dx,
            0,
            dz,
            p.len,
            p.width,
            this.col.r,
            this.col.g,
            this.col.b,
            1,
            SHAPE.streak,
            seed,
            p.hot,
          );
          break;
        }
        case 'round': {
          const p = PROJECTILE.round;
          rgb(p.color, this.col);
          add.streak(
            cam,
            x,
            y,
            z,
            dx,
            0,
            dz,
            p.len,
            p.width,
            this.col.r,
            this.col.g,
            this.col.b,
            1,
            SHAPE.streak,
            seed,
            p.hot,
          );
          this.track(ent, x, z, time);
          break;
        }
        case 'canister': {
          const p = PROJECTILE.canister;
          const ttl = row.projectile.ttl ?? 0;
          const a = Math.min(1, Math.max(0, 1 - ttl / ENEMY.canisterSteps));
          const h = 0.6 + 4 * p.arc * a * (1 - a);
          rgb(p.color, this.col);
          // Trail follows the arc's slope.
          const slope = 4 * p.arc * (1 - 2 * a) * 0.12;
          const sl = Math.hypot(1, slope);
          add.streak(
            cam,
            x,
            h,
            z,
            dx / sl,
            slope / sl,
            dz / sl,
            p.len,
            p.width,
            this.col.r,
            this.col.g,
            this.col.b,
            0.8,
            SHAPE.puff,
            seed,
            p.hot,
          );
          if (nCan < this.canisters.instanceMatrix.count) {
            this.e.set(time * 9 + seed * 6, Math.atan2(dx, dz), time * 5);
            this.q.setFromEuler(this.e);
            this.mtx.compose(this.v.set(x, h, z), this.q, this.one);
            this.canisters.setMatrixAt(nCan++, this.mtx);
          }
          break;
        }
      }
    }
    // Afterimage lines of rifle rounds.
    for (const t of this.tracers) {
      if (t.id < 0) continue;
      const age = time - t.seen;
      if (!t.alive && age > 0.12) {
        t.id = -1;
        continue;
      }
      const p = PROJECTILE.round;
      const dx = t.hx - t.sx;
      const dz = t.hz - t.sz;
      const len = Math.hypot(dx, dz);
      if (len < 0.1) continue;
      rgb(p.color, this.col);
      const fade = t.alive ? 1 : 1 - age / 0.12;
      add.streak(
        cam,
        t.hx,
        PROJECTILE.height,
        t.hz,
        dx / len,
        0,
        dz / len,
        len,
        0.03,
        this.col.r,
        this.col.g,
        this.col.b,
        p.afterAlpha * fade,
        SHAPE.streak,
        0,
        2,
      );
    }
    this.canisters.count = nCan;
    this.canisters.visible = nCan > 0;
    if (nCan > 0) {
      this.canisters.instanceMatrix.clearUpdateRanges();
      this.canisters.instanceMatrix.addUpdateRange(0, nCan * 16);
      this.canisters.instanceMatrix.needsUpdate = true;
    }
  }

  private track(id: number, x: number, z: number, time: number): void {
    let free: Tracer | null = null;
    for (const t of this.tracers) {
      if (t.id === id) {
        t.hx = x;
        t.hz = z;
        t.seen = time;
        t.alive = true;
        return;
      }
      if (t.id < 0 && !free) free = t;
    }
    if (!free) return;
    free.id = id;
    free.sx = x;
    free.sz = z;
    free.hx = x;
    free.hz = z;
    free.seen = time;
    free.alive = true;
  }

  clear(): void {
    for (const t of this.tracers) t.id = -1;
    this.canisters.count = 0;
  }

  dispose(): void {
    this.canisters.geometry.dispose();
    this.canisters.dispose();
    this.canisters.removeFromParent();
  }
}

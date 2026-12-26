/**
 * Key light: the one shadow-casting light (a sodium floodlight high above the block), plus a
 * dim cold hemisphere fill.
 *
 * The shadow camera is a tight box around the focus. It follows the focus in steps of one
 * shadow texel measured in light space, so static shadows do not shimmer while the player moves.
 */

import * as THREE from 'three/webgpu';
import { BLOOM_GALLERY_COLOR_GRADING } from '../../../../sim/systems';
import type { TilesetSpec } from '../tilesets';
import { ATMOSPHERE, KEY_LIGHT } from '../tuning';
import { keyTint } from './keyTints';

/**
 * How far from the focus (metres on the ground) something can stand and still throw a shadow
 * into the key light's shadow box. The box is square across the light direction, so its
 * footprint on the ground is stretched along the light by 1 / sin(elevation).
 */
export function keyShadowReach(): number {
  const f = KEY_LIGHT.from;
  const sinElevation = f.y / Math.hypot(f.x, f.y, f.z);
  return Math.hypot(KEY_LIGHT.halfSize, KEY_LIGHT.halfSize / sinElevation);
}

/** Stationary shadow map refresh cadence in combat zones (30 Hz). */
export const COMBAT_SHADOW_INTERVAL_S = 1 / 30;
/** Stationary shadow map refresh cadence in hub zones (15 Hz). */
export const HUB_SHADOW_INTERVAL_S = 1 / 15;

export interface KeyLightOptions {
  /** Keep `shadow.autoUpdate = true` so golden screenshots and `?test=1` remain bit-identical. */
  testMode?: boolean;
  /** Default hub cadence mode (15 Hz stationary vs 30 Hz in combat). */
  inHub?: boolean;
}

export class KeyLight {
  readonly sun: THREE.DirectionalLight;
  readonly fill: THREE.HemisphereLight;
  private readonly dir = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly snapped = new THREE.Vector3();
  private readonly texel: number;
  private readonly testMode: boolean;
  private readonly defaultInHub: boolean;
  private shadowAge = 0;
  private lastX = Number.NaN;
  private lastZ = Number.NaN;
  private lastRs = Number.NaN;
  private lastUs = Number.NaN;
  private lastD = Number.NaN;

  constructor(
    parent: THREE.Object3D,
    shadowMapSize: number,
    tileset?: TilesetSpec,
    options?: KeyLightOptions,
  ) {
    this.testMode = options?.testMode ?? false;
    this.defaultInHub = options?.inHub ?? false;
    const isWhite = tileset?.whiteMode ?? false;
    const keyColor = new THREE.Color(isWhite ? 0xf6f8fc : KEY_LIGHT.color);
    const grade = tileset?.id === 'bloom_gallery' ? BLOOM_GALLERY_COLOR_GRADING : null;
    if (grade) keyColor.set(grade.keyLightHex);
    const tint = tileset && !isWhite && !grade ? keyTint(tileset) : null;
    if (tint) keyColor.lerp(new THREE.Color(tint.color), tint.mix);
    const keyIntensity = isWhite ? 2.85 : 3.55 * (tint?.strength ?? 1);
    this.sun = new THREE.DirectionalLight(keyColor, keyIntensity);
    this.sun.name = 'key-sodium';
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    this.sun.shadow.bias = KEY_LIGHT.bias;
    this.sun.shadow.normalBias = KEY_LIGHT.normalBias;
    const cam = this.sun.shadow.camera;
    cam.left = -KEY_LIGHT.halfSize;
    cam.right = KEY_LIGHT.halfSize;
    cam.top = KEY_LIGHT.halfSize;
    cam.bottom = -KEY_LIGHT.halfSize;
    cam.near = KEY_LIGHT.near;
    cam.far = KEY_LIGHT.far;
    cam.updateProjectionMatrix();
    this.texel = (KEY_LIGHT.halfSize * 2) / shadowMapSize;
    // The filter counts in pixels of the map, which are 4 to 14 cm wide.
    this.sun.shadow.radius = KEY_LIGHT.edge / this.texel;
    // Demand-driven / paced shadow map updates in WebGPURenderer (ShadowBaseNode checks
    // `shadow.needsUpdate || shadow.autoUpdate`). Keep autoUpdate enabled in testMode for
    // bit-identical golden screenshots; otherwise render immediately on frame 0 / warm-up
    // and refresh on texel snaps or at 30 Hz (combat) / 15 Hz (hub).
    if (this.testMode) {
      this.sun.shadow.autoUpdate = true;
    } else {
      this.sun.shadow.autoUpdate = false;
      this.sun.shadow.needsUpdate = true;
    }
    this.dir.set(KEY_LIGHT.from.x, KEY_LIGHT.from.y, KEY_LIGHT.from.z).normalize();
    this.right.crossVectors(new THREE.Vector3(0, 1, 0), this.dir).normalize();
    this.up.crossVectors(this.dir, this.right).normalize();
    parent.add(this.sun);
    parent.add(this.sun.target);

    // Balanced chiaroscuro fill: keep dynamic shadows dramatic without crushing floor textures to black.
    const hemiSky = isWhite ? 0xe8edf5 : ATMOSPHERE.hemiSky;
    const hemiGround = isWhite ? 0x8a929e : 0x1a1e26;
    const hemiIntensity = isWhite ? 0.92 : 0.62;
    this.fill = new THREE.HemisphereLight(
      grade?.rimLightHex ?? hemiSky,
      grade?.ambientHex ?? hemiGround,
      hemiIntensity,
    );
    this.fill.name = 'fill-hemi';
    parent.add(this.fill);
  }

  /** Forces the directional shadow map to re-render on the next frame (e.g. after level rebuild). */
  markShadowDirty(): void {
    this.sun.shadow.needsUpdate = true;
    this.shadowAge = 0;
  }

  /**
   * Centres the shadow box on the focus, snapped to whole texels in light space, and paces
   * directional shadow map updates when not in `testMode`.
   */
  follow(x: number, z: number, dt = 1 / 60, inHub = this.defaultInHub): void {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    let snappedMoved = false;
    if (x !== this.lastX || z !== this.lastZ) {
      const r = this.right.x * x + this.right.z * z;
      const u = this.up.x * x + this.up.z * z;
      const d = this.dir.x * x + this.dir.z * z;
      const rs = Math.round(r / this.texel) * this.texel;
      const us = Math.round(u / this.texel) * this.texel;
      const depthEps = Math.max(0.05, this.texel);
      if (rs !== this.lastRs || us !== this.lastUs || !(Math.abs(d - this.lastD) < depthEps)) {
        this.lastX = x;
        this.lastZ = z;
        this.lastRs = rs;
        this.lastUs = us;
        this.lastD = d;
        this.snapped
          .copy(this.right)
          .multiplyScalar(rs)
          .addScaledVector(this.up, us)
          .addScaledVector(this.dir, d);
        // Keep the box centre on the ground plane's focus height.
        this.sun.target.position.copy(this.snapped);
        this.sun.position.copy(this.snapped).addScaledVector(this.dir, KEY_LIGHT.distance);
        this.sun.target.updateMatrixWorld();
        this.sun.updateMatrixWorld();
        snappedMoved = true;
      } else {
        this.lastX = x;
        this.lastZ = z;
      }
    }

    if (this.testMode) return;

    if (snappedMoved) {
      this.sun.shadow.needsUpdate = true;
      this.shadowAge = 0;
      return;
    }

    const step = Number.isFinite(dt) && dt > 0 ? dt : 0;
    this.shadowAge += step;
    const interval = inHub ? HUB_SHADOW_INTERVAL_S : COMBAT_SHADOW_INTERVAL_S;
    if (this.shadowAge >= interval - 1e-6) {
      this.sun.shadow.needsUpdate = true;
      this.shadowAge = 0;
    }
  }

  dispose(): void {
    this.sun.removeFromParent();
    this.sun.target.removeFromParent();
    this.fill.removeFromParent();
    this.sun.shadow.dispose();
    this.sun.dispose();
    this.fill.dispose();
  }
}

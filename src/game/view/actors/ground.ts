/**
 * Ground marks under figures, one instanced draw call for all of them:
 * - a soft contact shadow blob under every drawn figure (skinned or impostor), so figures sit
 *   on the wet floor even where no real shadow reaches them
 * - the player's faint cyan ground ring with slowly turning dashes and an inner tick ring, so
 *   Unit K-04 is findable in any crowd
 * Written per frame in place; nothing allocates.
 */
import {
  abs,
  atan,
  float,
  fract,
  instancedDynamicBufferAttribute,
  length,
  max,
  mix,
  positionGeometry,
  pow,
  smoothstep,
  step,
  vec2,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { viewTime } from '../fx/shared';
import { GROUND } from './tuning';

type F = Node<'float'>;

export class GroundMarks {
  readonly mesh: THREE.InstancedMesh;
  private readonly par: THREE.InstancedBufferAttribute;
  private readonly m: Float32Array;
  private readonly p: Float32Array;
  count = 0;

  constructor(capacity: number = GROUND.capacity) {
    const geo = new THREE.PlaneGeometry(2, 2);
    geo.rotateX(-Math.PI / 2);
    this.par = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.p = this.par.array as Float32Array;
    const par = instancedDynamicBufferAttribute(this.par, 'vec4') as unknown as Node<'vec4'>;
    const kind = par.x as unknown as F;
    const alpha = par.y as unknown as F;
    const uvp = vec2(positionGeometry.x, positionGeometry.z) as unknown as Node<'vec2'>;
    const r = length(uvp) as F;
    // Blob: soft falloff, darkest under the feet.
    const blob = pow(float(1).sub(smoothstep(0.0, 1.0, r)), 1.6) as F;
    // Ring: outer dashed ring turning slowly, a fine inner ring, faint fill.
    const theta = atan(uvp.x, uvp.y) as F;
    const dash = step(
      0.35,
      fract(
        theta
          .div(Math.PI * 2)
          .mul(18)
          .add(viewTime.mul(0.25)),
      ),
    ) as F;
    const outer = float(1)
      .sub(smoothstep(0.0, 0.05, abs(r.sub(0.9))))
      .mul(dash.mul(0.6).add(0.15)) as F;
    const inner = float(1)
      .sub(smoothstep(0.0, 0.02, abs(r.sub(0.72))))
      .mul(0.35) as F;
    const fill = float(1)
      .sub(smoothstep(0.2, 0.9, r))
      .mul(0.04) as F;
    const ring = max(max(outer, inner), fill) as F;
    const isRing = step(0.5, kind) as F;
    const mask = mix(blob, ring, isRing).mul(alpha) as F;
    const mat = new THREE.MeshBasicNodeMaterial();
    mat.name = 'actor_ground';
    mat.transparent = true;
    mat.depthWrite = false;
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -1;
    mat.polygonOffsetUnits = -1;
    const cyan = new THREE.Color(GROUND.ringColor);
    mat.colorNode = mix(vec3(0.0, 0.004, 0.008), vec3(cyan.r, cyan.g, cyan.b).mul(GROUND.ringGain), isRing);
    mat.opacityNode = mask.min(1);
    this.mesh = new THREE.InstancedMesh(geo, mat, capacity);
    this.mesh.name = 'actor_ground';
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.renderOrder = 5;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.m = this.mesh.instanceMatrix.array as Float32Array;
  }

  begin(): void {
    this.count = 0;
  }

  /** kind 0 blob, 1 ring. */
  push(x: number, z: number, radius: number, kind: number, alpha: number): void {
    if (this.count >= this.mesh.instanceMatrix.count) return;
    const i = this.count++;
    const o = i * 16;
    const m = this.m;
    m.fill(0, o, o + 16);
    m[o] = radius;
    m[o + 5] = 1;
    m[o + 10] = radius;
    m[o + 12] = x;
    m[o + 13] = kind > 0.5 ? 0.03 : 0.02;
    m[o + 14] = z;
    m[o + 15] = 1;
    this.p[i * 4] = kind;
    this.p[i * 4 + 1] = alpha;
  }

  end(): void {
    const n = this.count;
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (n === 0) return;
    const im = this.mesh.instanceMatrix;
    im.clearUpdateRanges();
    im.addUpdateRange(0, n * 16);
    im.needsUpdate = true;
    this.par.clearUpdateRanges();
    this.par.addUpdateRange(0, n * 4);
    this.par.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
    this.mesh.removeFromParent();
  }
}

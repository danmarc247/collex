/**
 * Swirling Concentric Portal Vortex & Turing Medallion (ref-35.jpg + ref-22.jpg + ttKGDt inspiration).
 *
 * Rendered on every Hub Gate and Zone Exit pad in a single draw call, precisely color-graded
 * to the active regional tileset's primary and secondary accents.
 */

import { atan, fract, length, mix, mx_noise_float, sin, smoothstep, uv, vec2, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { Level } from '../../../../sim/level';
import { screenPlate } from '../../atmosphere';
import type { TilesetSpec } from '../tilesets';
import type { LevelUniforms } from '../uniforms';

export interface PortalVortexPart {
  readonly mesh: THREE.Mesh | null;
  dispose(): void;
}

export function createPortalVortex(level: Level, u: LevelUniforms, tileset: TilesetSpec): PortalVortexPart {
  const portals = level.stations.filter((s) => s.kind === 'gate' || s.kind === 'exit');
  if (portals.length === 0) return { mesh: null, dispose() {} };

  const geo = screenPlate(3.4, 3.4);
  geo.rotateX(-Math.PI / 2);

  const prim = new THREE.Color(tileset.primaryAccent);
  const sec = new THREE.Color(tileset.secondaryAccent);
  const primV = vec3(prim.r, prim.g, prim.b);
  const secV = vec3(sec.r, sec.g, sec.b);

  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: tileset.whiteMode ? THREE.NormalBlending : THREE.AdditiveBlending,
  });
  mat.name = `portal-vortex-${tileset.id}`;

  const p = uv().sub(0.5).mul(2);
  const r = length(p);
  const ang = atan(p.y, p.x);

  // Counter-rotating concentric grainy arc rings (ref-35.jpg) + vortex twist (ttKGDt).
  const ringIdx = r.mul(9.0).floor();
  const dir = sin(ringIdx.mul(4.1)).sign();
  const spin = ang.add(u.time.mul(0.85).mul(dir)).add(r.mul(3.2));
  const arcGap = smoothstep(
    0.15,
    0.28,
    fract(
      spin
        .div(Math.PI * 2)
        .mul(2.0)
        .add(ringIdx.mul(0.37)),
    ),
  );
  const ringBand = smoothstep(0.12, 0.22, fract(r.mul(9.0))).mul(
    smoothstep(0.12, 0.22, fract(r.mul(9.0)).oneMinus()),
  );

  // Fine analog static grain inside the concentric arcs (ref-35.jpg).
  const grain = mx_noise_float(vec2(p.x.mul(22), p.y.mul(22)).add(vec2(u.time.mul(3.2), 0)))
    .mul(0.35)
    .add(0.65);

  const discMask = smoothstep(0.78, 1.0, r)
    .oneMinus()
    .mul(smoothstep(0.06, 0.18, r));
  const coreGlow = smoothstep(0.0, 0.32, r).oneMinus().mul(0.85);
  const tint = mix(
    primV,
    secV,
    sin(ringIdx.mul(1.7).add(u.time.mul(0.4)))
      .mul(0.5)
      .add(0.5),
  );
  const alpha = discMask.mul(ringBand).mul(arcGap).mul(grain).mul(0.82).add(coreGlow);

  mat.colorNode = vec4(tint.mul(alpha.mul(1.35)), alpha.clamp(0, 1));

  // Place at the primary portal (gate or exit).
  const target = portals[0] as (typeof portals)[number];
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'portal-vortex';
  mesh.position.set(target.x, 0.045, target.z);
  mesh.renderOrder = 3;
  mesh.updateMatrix();
  mesh.matrixAutoUpdate = false;

  return {
    mesh,
    dispose() {
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}

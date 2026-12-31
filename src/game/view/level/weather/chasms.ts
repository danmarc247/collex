import {
  attribute,
  cameraPosition,
  cos,
  fract,
  length,
  mx_noise_float,
  positionWorld,
  sin,
  smoothstep,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { HEX_ROW, HEX_W } from '../../../../sim/core';
import type { Level } from '../../../../sim/level';
import { cornerAttr, QuadBatch, quadMesh } from '../kit/quadBatch';
import { TILESETS, type TilesetId } from '../tilesets';
import { floorDistance, floorOf } from '../towers/sightLine';
import type { LevelUniforms } from '../uniforms';
import { wallHeight } from '../walls/wallGeometry';
import type { FaultPlace } from './faultPlaces';
import type { WeatherPart } from './rain';

type Mouth = Pick<FaultPlace, 'x' | 'z' | 'yaw'>;
/** Leave a solid shoulder on every side of a 4.8 by 1.65 metre opening, even at corridor bends. */
export function shaftSites(level: Level, sites: readonly Mouth[]) {
  const floor = floorOf(level);
  const found: Mouth[] = [];
  const protectedSites = [level.start, level.exit, ...level.stations];
  const trySite = (x: number, z: number, yaw: number) => {
    if (x < 2.8 || z < 2.8 || x > level.w * HEX_W - 2.8 || z > level.h * HEX_ROW - 2.8) return;
    if (found.some((p) => Math.hypot(p.x - x, p.z - z) < 9)) return;
    if (protectedSites.some((p) => Math.hypot(p.x - x, p.z - z) < 7)) return;
    const distance = floorDistance(floor, x, z);
    if (distance >= 2.78 && distance <= 4.2) found.push({ x, z, yaw });
  };
  for (const { x, z, yaw } of sites) {
    trySite(x - Math.sin(yaw) * 3.65, z - Math.cos(yaw) * 3.65, yaw);
    if (found.length === 5) return found;
  }
  // Tight bends can leave every service fitting facing a neighbouring corridor.
  for (let z = 3; z < level.h * HEX_ROW && found.length < 3; z += 2.5) {
    for (let x = 3; x < level.w * HEX_W && found.length < 3; x += 2.5)
      trySite(x, z, ((found.length % 2) * Math.PI) / 3);
  }
  return found;
}

/** Optical depth inside the black wall caps. A fixed steel lip occludes the moving layer below it. */
export function createChasms(
  id: TilesetId,
  level: Level,
  sites: readonly Mouth[],
  u: LevelUniforms,
): (WeatherPart & { mouths: readonly Mouth[]; hot: boolean }) | null {
  const hot = id === 'ferrofluid_forge' || id === 'sodium_lightbox';
  if (!hot && id !== 'splintered_web' && id !== 'synaptic_cortex') return null;
  const mouths = shaftSites(level, sites);
  if (!mouths.length) return null;
  const batch = new QuadBatch(mouths.length, [{ name: 'aShaft', size: 4 }]);
  mouths.forEach(({ x, z, yaw }, i) => {
    batch.set('aShaft', i, x, z, yaw, i * 1.73);
  });
  const a = attribute('aShaft', 'vec4');
  const q = cornerAttr(),
    tangent = vec2(cos(a.z), sin(a.z).negate()),
    normal = vec2(sin(a.z), cos(a.z)).negate();
  const p = a.xy.add(tangent.mul(q.x.mul(4.8))).add(normal.mul(q.y.sub(0.5).mul(1.65)));
  const m = new THREE.MeshBasicNodeMaterial();
  m.fog = false;
  m.positionNode = vec3(p.x, wallHeight(level, 0, 0, TILESETS[id]) + 0.016, p.y);
  const time = u.airTime.mul(hot ? 0.73 : 0.26).add(a.w);
  const view = positionWorld.sub(cameraPosition).normalize();
  const uv = vec2(q.x, q.y.sub(0.5));
  // The concrete rim, inner steel bands and sump intersect the sight ray at different depths.
  const shift = vec2(view.xz.dot(tangent), view.xz.dot(normal))
    .div(view.y.abs().max(0.44))
    .mul(vec2(0.22, 0.62));
  const deep = uv.add(shift);
  const local = (depth: number) => uv.add(shift.mul(depth)).abs();
  const edge = (depth: number) => local(depth).y.max(local(depth).x.sub(0.29).mul(3));
  const inside = (depth: number) => smoothstep(0.392, 0.423, edge(depth)).oneMinus();
  const mouth = inside(0);
  const bottom = inside(1);
  const glow = hot ? vec3(0.84, 0.141, 0.015) : vec3(0.009, 0.34, 0.078);
  const cloud = mx_noise_float(vec3(deep.x.mul(15), deep.y.mul(3.2).sub(time), time.mul(0.67)));
  const plume = mx_noise_float(vec3(deep.x.mul(29).add(cloud), deep.y.mul(4.1).sub(time.mul(2)), time));
  const turbulence = cloud.mul(0.63).add(plume.mul(0.37));
  const liquid = sin(
    length(deep.mul(vec2(3, 1)))
      .mul(22)
      .add(turbulence.mul(5))
      .sub(time.mul(4)),
  );
  const heat = hot
    ? turbulence.mul(0.74).add(0.5).max(0).pow(1.7)
    : liquid.mul(0.17).add(0.46).add(turbulence.mul(0.13));
  const layer = (d: number) => smoothstep(0.004, 0.024, edge(d).sub(0.398).abs()).oneMinus();
  const ribs = fract(uv.x.mul(23)).sub(0.5).abs();
  const lining = layer(0.18)
    .mul(0.17)
    .add(layer(0.52).mul(0.26))
    .add(layer(0.86).mul(0.41))
    .add(smoothstep(0.35, 0.47, ribs).mul(0.074))
    .add(0.038);
  const light = glow.mul(lining.mul(bottom.oneMinus()).add(heat.mul(bottom)));
  const crest = hot ? vec3(1, 0.48, 0.06) : vec3(0.09, 0.54, 0.24);
  const bright = crest
    .mul(smoothstep(hot ? 0.49 : 0.84, hot ? 0.94 : 0.99, hot ? heat : liquid))
    .mul(bottom)
    .mul(0.48);
  // One torn section, a channel on each girder and a return flange catching the light below.
  const lattice = fract(uv.x.mul(5).add(0.5)).sub(0.5).abs();
  const torn = uv.x.sub(a.w.sin().mul(0.21)).abs().add(uv.y.mul(0.06));
  const broken = smoothstep(0.067, 0.1, torn);
  const girder = smoothstep(0.041, 0.062, lattice).oneMinus().mul(broken);
  const bevel = smoothstep(0.008, 0.025, lattice.sub(0.045).abs()).oneMinus().mul(broken);
  const lip = smoothstep(0.006, 0.021, edge(0).sub(0.442).abs()).oneMinus();
  const flange = lip.add(bevel.mul(mouth)).mul(0.18);
  const steel = vec3(0.038, 0.042, 0.044).add(glow.mul(0.28));
  m.colorNode = light.add(bright).mul(mouth).mul(girder.oneMinus()).add(steel.mul(flange));
  return {
    mouths,
    hot,
    mesh: quadMesh(batch, m, hot ? 'furnace-shafts' : 'acid-shafts'),
    dispose() {
      batch.dispose();
      m.dispose();
    },
  };
}

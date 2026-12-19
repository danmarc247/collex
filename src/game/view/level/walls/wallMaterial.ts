/**
 * Clean, solid PBR hexagonal wall material (zero noisy procedural shader slop, zero transparency).
 *
 * Grounded scanned concrete/metal walls with deep base contact AO, crisp sculpted hex rims
 * dropping smoothly into pure #000000 matte void (ref-77.jpg), and a single restrained
 * architectural rim accent per tileset.
 */
import {
  attribute,
  float,
  mix,
  mx_noise_float,
  normalLocal,
  output,
  positionWorld,
  smoothstep,
  step,
  texture,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { SurfaceMaps } from '../../../../engine/assets/loader';
import { tintedAlbedo } from '../../../../engine/materials/surfaceTint';
import type { TilesetSpec } from '../tilesets';
import { WALLS } from '../tuning';
import type { LevelUniforms } from '../uniforms';

export function createWallMaterial(
  maps: SurfaceMaps,
  _u: LevelUniforms,
  detail: boolean,
  tileset?: TilesetSpec,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = `walls-${tileset?.id ?? 'default'}`;
  const y = positionWorld.y;
  const isTop = step(0.5, normalLocal.y);
  const wuv = uv();
  const uvT = wuv.div(maps.tile);

  // Side: grounded scanned concrete/industrial wall with subtle vertical weathering & floor-contact AO.
  const base = tintedAlbedo(
    maps.color,
    uvT,
    new THREE.Color(tileset?.wallTint ?? WALLS.tint),
    tileset?.whiteMode ? 0.25 : 0.85,
  );
  const orm = texture(maps.orm, uvT);
  const bottomAo = smoothstep(0, 0.85, y).mul(0.52).add(0.48);
  const grime = mx_noise_float(vec2(wuv.x.mul(0.65), y.mul(0.2)))
    .mul(0.14)
    .add(0.86);
  const sideColor = base.mul(bottomAo).mul(grime);

  // Top: sculpted hex rim bordering walkable terrain dropping seamlessly into pure #000000 matte void (ref-77.jpg).
  const e = attribute('aExpose', 'vec4');
  const rimMask = smoothstep(0.54, 0.96, e.x);
  const edge = smoothstep(0.88, 0.99, e.x);
  const voidBg = new THREE.Color(tileset?.whiteMode ? tileset.bgColor : 0x000000);
  const top = new THREE.Color(tileset?.wallTopTint ?? WALLS.topColor);
  const edgeCol = new THREE.Color(tileset?.wallEdgeTint ?? WALLS.edgeColor);
  const rimCol = mix(vec3(top.r, top.g, top.b), vec3(edgeCol.r, edgeCol.g, edgeCol.b), edge.mul(0.55));
  const topColor = mix(vec3(voidBg.r, voidBg.g, voidBg.b), rimCol, rimMask);

  // Tasteful, ultra-cheap Lygia-inspired architectural trim (4 ALU ops: subtle rim hairline + recessed horizontal datum line).
  const prim = new THREE.Color(tileset?.primaryAccent ?? 0x18e0d0);
  const sec = new THREE.Color(tileset?.secondaryAccent ?? 0xff2442);
  const primV = vec3(prim.r, prim.g, prim.b);
  const secV = vec3(sec.r, sec.g, sec.b);
  const datumLine = smoothstep(0.032, 0.008, y.sub(1.15).abs()).mul(float(1).sub(isTop)).mul(0.14);
  const rimEmissive = detail ? primV.mul(edge.mul(isTop)).mul(0.22).add(secV.mul(datumLine)) : vec3(0, 0, 0);

  mat.colorNode = vec4(mix(sideColor, topColor, isTop), 1);
  mat.emissiveNode = rimEmissive;
  mat.normalMap = maps.normal;
  mat.normalScale = new THREE.Vector2(1.1, 1.1);
  mat.roughnessNode = mix(orm.g.mul(0.88).clamp(0.28, 1), float(tileset?.whiteMode ? 0.78 : 0.95), isTop);
  mat.metalnessNode = orm.b.mul(0.22).mul(float(1).sub(isTop));
  mat.aoNode = mix(orm.r, float(1), isTop);
  // The top away from the rim is void, not a lit surface: a black albedo still picks up specular
  // light and fog and reads as dark brown. Replace the finished colour there with the void colour.
  const voidMask = isTop.mul(float(1).sub(rimMask));
  mat.outputNode = vec4(mix(output.rgb, vec3(voidBg.r, voidBg.g, voidBg.b), voidMask), output.a);
  return mat;
}

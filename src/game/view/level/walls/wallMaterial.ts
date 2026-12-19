/**
 * Clean, solid PBR hexagonal wall material (zero noisy procedural shader slop, zero transparency).
 *
 * Grounded scanned concrete/metal walls with deep base contact AO, crisp sculpted hex rims
 * dropping smoothly into pure #000000 matte void (ref-77.jpg), and a single restrained
 * architectural rim accent per tileset.
 */
import {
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

  // Ceiling over every unwalkable cell (Tile.WALL and Tile.VOID): solid unlit matte #000000
  // (or high-key bgColor in Installment IV whiteMode) with full depthWrite so no models bleed through.
  const voidBg = new THREE.Color(tileset?.whiteMode ? tileset.bgColor : 0x000000);
  const voidV = vec3(voidBg.r, voidBg.g, voidBg.b);

  // Subtle horizontal datum line on vertical wall sides only (zero emissive on ceiling).
  const sec = new THREE.Color(tileset?.secondaryAccent ?? 0xff2442);
  const secV = vec3(sec.r, sec.g, sec.b);
  const datumLine = smoothstep(0.032, 0.008, y.sub(1.15).abs()).mul(float(1).sub(isTop)).mul(0.14);
  const sideEmissive = detail ? secV.mul(datumLine) : vec3(0, 0, 0);

  mat.colorNode = vec4(mix(sideColor, voidV, isTop), 1);
  mat.emissiveNode = sideEmissive;
  mat.normalMap = maps.normal;
  mat.normalScale = new THREE.Vector2(1.1, 1.1);
  mat.roughnessNode = mix(orm.g.mul(0.88).clamp(0.28, 1), float(1), isTop);
  mat.metalnessNode = orm.b.mul(0.22).mul(float(1).sub(isTop));
  mat.aoNode = mix(orm.r, float(1), isTop);
  // Replace the entire finished ceiling colour with pure unlit void colour (zero specular/fog lift).
  mat.outputNode = vec4(mix(output.rgb, voidV, isTop), output.a);
  return mat;
}

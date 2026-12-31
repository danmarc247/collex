/**
 * Kit material: ONE material that draws every PartKit object (props, station landmarks).
 *
 * Reads the per-vertex attributes written by PartKit: colour, aSurf (emissive, roughness,
 * metalness, effect id), aMat (detail texture id) and box-projected uvs. Detail sets (rust,
 * plastic) modulate the vertex colour with their scanned variation, normalised so the
 * vertex colour stays the mean. Animated effects (CRT screens, blinking LEDs, the exit ring,
 * beacons) run on the shared light clock.
 */
import {
  attribute,
  float,
  floor,
  fract,
  mix,
  positionWorld,
  sin,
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
import { type FloatNode, hash11, hash12, type Vec3Node } from '../../../../engine/fx';
import { glowsLikeALamp } from '../../../../engine/glow';
import { measureMeanColor } from '../../../../engine/materials';
import { brushedAlloy } from '../../actors/alloy';
import { wornPaint } from '../harmony/objectWear';
import type { ZonePalette } from '../harmony/zonePalettes';
import { zoneWear } from '../harmony/zoneWear';
import { metalBounce } from '../props/fieldSurface';
import { STATIONS } from '../tuning';
import type { LevelUniforms } from '../uniforms';
import { DETAIL, FX } from './partKit';

type KitDetail = Pick<SurfaceMaps, 'color' | 'tile'>;

export interface KitDetailMaps {
  rust: KitDetail;
  plastic: KitDetail;
}

const is = (id: FloatNode, n: number): FloatNode => step(id.sub(n).abs(), float(0.5));

function normalisedDetail(maps: KitDetail, uvm: ReturnType<typeof uv>): Vec3Node {
  const mean = measureMeanColor(maps.color);
  const lum = (mean.r + mean.g + mean.b) / 3;
  // Luminance-only variation keeps the vertex colour's hue.
  const t = texture(maps.color, uvm.div(maps.tile)).rgb;
  const l = t.r
    .add(t.g)
    .add(t.b)
    .div(3 * lum);
  return vec3(l, l, l).clamp(0.2, 2.2);
}

/** Effect multiplier for the emissive term, by effect id. */
export function kitEffects(
  fx: FloatNode,
  u: LevelUniforms,
): { glow: FloatNode; tint: Vec3Node; tintMix: FloatNode } {
  // Stands at 0 with Reduce flashing: every term below has a readable level there.
  const t = u.lightTime;
  const uvm = uv();
  const cell = floor(positionWorld.xz.mul(0.5));
  const seed = hash12(cell);

  // CRT: scanlines, rolling bar, blocky data, frame flicker.
  const scan = sin(positionWorld.y.mul(520)).mul(0.18).add(0.82);
  const roll = smoothstep(0.0, 0.08, fract(positionWorld.y.mul(1.2).sub(t.mul(0.4)).add(seed)))
    .mul(0.35)
    .add(0.65);
  const data = step(0.55, hash12(floor(vec2(uvm.x.mul(26), uvm.y.mul(18).sub(floor(t.mul(2.0)))))).add(seed));
  const flick = hash11(floor(t.mul(6)).add(seed.mul(97)))
    .mul(0.15)
    .add(0.85);
  const screen = scan
    .mul(roll)
    .mul(mix(float(0.55), float(1.15), data))
    .mul(flick);

  const blink = step(fract(t.mul(0.9).add(seed)), float(0.14));
  const pulse = sin(t.mul(3.2)).mul(0.35).add(0.75);
  const beacon = sin(t.mul(5.5).add(0.9)).max(0).pow(6).mul(1.6).add(0.15);

  // The missing phosphor cells stay dark. Slow bands of interference dim the remaining glass.
  const staticBand = sin(positionWorld.x.add(positionWorld.z).mul(37).add(t.mul(2.1)))
    .mul(0.5)
    .add(0.5);
  const loose = smoothstep(0.52, 0.98, sin(t.mul(1.38).add(seed.mul(55))));
  const glow = float(1)
    .add(is(fx, FX.SCREEN).mul(screen.sub(1)))
    .sub(is(fx, FX.FAULT).mul(loose).mul(staticBand.mul(0.42).add(0.37)))
    .add(is(fx, FX.BLINK).mul(blink.sub(1)))
    .add(is(fx, FX.EXIT_RING).mul(pulse.sub(1)))
    .add(is(fx, FX.BEACON).mul(beacon.sub(1)));

  const closed = new THREE.Color(STATIONS.exitClosed);
  const open = new THREE.Color(STATIONS.exitOpen);
  const ringCol = mix(vec3(closed.r, closed.g, closed.b), vec3(open.r, open.g, open.b), u.exitOpen);
  return { glow, tint: ringCol, tintMix: is(fx, FX.EXIT_RING) };
}

export function createKitMaterial(
  name: string,
  maps: KitDetailMaps,
  u: LevelUniforms,
  palette?: ZonePalette,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = name;
  const base = attribute('color', 'vec3');
  const surf = attribute('aSurf', 'vec4');
  const m = attribute('aMat', 'float');
  const uvm = uv();

  const dRust = normalisedDetail(maps.rust, uvm);
  const dPla = normalisedDetail(maps.plastic, uvm);
  const detail = vec3(1, 1, 1)
    .add(dRust.sub(1).mul(is(m, DETAIL.RUST).mul(0.8)))
    .add(dPla.sub(1).mul(is(m, DETAIL.PLASTIC).mul(0.5)));

  const fx = kitEffects(surf.w, u);
  const color = mix(base, fx.tint, fx.tintMix);
  // The scanned plastic would leave dark blots on white.
  const enamel = color.mul(palette?.pale ? mix(vec3(1, 1, 1), detail, 0.35) : detail);
  // The kit counts two units per metre.
  const aged = wornPaint(uvm.mul(0.5), palette);
  mat.colorNode = vec4(zoneWear(mat, 1.13, 0.74, palette)(aged(enamel)), 1);
  const grain = brushedAlloy(mat);
  const rough = grain ? surf.y.add(grain.mul(surf.z)) : surf.y;
  mat.roughnessNode = rough.mul(mix(float(1), detail.x.mul(0.3).add(0.7), step(0.5, m))).clamp(0.03, 1);
  mat.metalnessNode = surf.z;
  mat.emissiveNode = color.mul(surf.x).mul(fx.glow).add(metalBounce().mul(surf.z));
  glowsLikeALamp(mat);
  return mat;
}

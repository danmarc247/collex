/**
 * Wall material: wet poured concrete, dark tops with a cold edge line, line-of-sight cut-out.
 *
 * - Sides: concrete_wall scan in wall-space UVs (metres along, metres up), grime toward the
 *   base, vertical wet streaks from the top (darker and glossier).
 *   Detailed tiers add formwork panel seams and tie holes as extra relief.
 * - Tops: near-black (seen from above they would otherwise read as floor) with a thin cool
 *   highlight along edges that face the playfield, so the layout reads at a glance.
 * - Fade: fragments in a tube around the camera-to-focus line dissolve with a screen-door
 *   dither (opaque material, no sorting). Shadows ignore the fade.
 */
import {
  attribute,
  bool,
  cameraPosition,
  float,
  fract,
  max,
  mix,
  mx_noise_float,
  normalLocal,
  normalMap,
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
import { ditherKeep } from '../../../../engine/fx/dither';
import { lineOfSightFade } from '../../../../engine/fx/lineOfSight';
import type { FloatNode } from '../../../../engine/fx/tsl';
import { tintedAlbedo } from '../../../../engine/materials/surfaceTint';
import { WALLS } from '../tuning';
import type { LevelUniforms } from '../uniforms';

export function createWallMaterial(
  maps: SurfaceMaps,
  u: LevelUniforms,
  detail: boolean,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = 'walls';
  const y = positionWorld.y;
  const isTop = step(0.5, normalLocal.y);
  const side = float(1).sub(isTop);
  const wuv = uv();
  const uvT = wuv.div(maps.tile);

  const tint = new THREE.Color(WALLS.tint);
  const base = tintedAlbedo(maps.color, uvT, tint, WALLS.contrast);
  const orm = texture(maps.orm, uvT);

  // Grime toward the base, wet streaks from the top.
  const grime = mix(float(1 - WALLS.grime), float(1), smoothstep(0.0, 1.3, y));
  const streakNoise = mx_noise_float(vec2(wuv.x.mul(5.5), y.mul(0.35)))
    .mul(0.5)
    .add(0.5);
  const streak = smoothstep(0.55, 0.85, streakNoise)
    .mul(smoothstep(0.2, 2.2, y))
    .mul(WALLS.streaks);
  let relief: FloatNode = float(0);
  if (detail) {
    // Formwork panels 2.4 x 1.2 m: dark seams and a grid of tie holes.
    const pu = fract(wuv.x.div(2.4));
    const pv = fract(y.div(1.2));
    const seam = max(
      smoothstep(0.012, 0.0, pu.min(pu.oneMinus())),
      smoothstep(0.02, 0.0, pv.min(pv.oneMinus())),
    );
    const tu = fract(wuv.x.div(0.6)).sub(0.5);
    const tv = fract(y.div(0.6)).sub(0.5);
    const tie = smoothstep(0.05, 0.03, vec2(tu, tv).length());
    relief = max(seam.mul(0.7), tie.mul(0.8));
  }
  const sideColor = base
    .mul(grime)
    .mul(float(1).sub(streak.mul(0.6)))
    .mul(float(1).sub(relief.mul(0.6)));

  // Top: poured concrete slab with expansion joints, subtle damp sheen, and double-bevel coping.
  const e = attribute('aExpose', 'vec4');
  const w = WALLS.edgeWidth;
  const edgeN = e.x.mul(smoothstep(w, 0, wuv.y));
  const edgeE = e.y.mul(smoothstep(w, 0, float(1).sub(wuv.x)));
  const edgeS = e.z.mul(smoothstep(w, 0, float(1).sub(wuv.y)));
  const edgeW = e.w.mul(smoothstep(w, 0, wuv.x));
  const edge = max(max(edgeN, edgeE), max(edgeS, edgeW));
  const innerW = w * 2.6;
  const innerN = e.x.mul(smoothstep(innerW, w * 1.1, wuv.y)).mul(smoothstep(w * 0.7, w * 1.1, wuv.y));
  const innerE = e.y
    .mul(smoothstep(innerW, w * 1.1, float(1).sub(wuv.x)))
    .mul(smoothstep(w * 0.7, w * 1.1, float(1).sub(wuv.x)));
  const innerS = e.z
    .mul(smoothstep(innerW, w * 1.1, float(1).sub(wuv.y)))
    .mul(smoothstep(w * 0.7, w * 1.1, float(1).sub(wuv.y)));
  const innerWEdge = e.w.mul(smoothstep(innerW, w * 1.1, wuv.x)).mul(smoothstep(w * 0.7, w * 1.1, wuv.x));
  const innerLine = max(max(innerN, innerE), max(innerS, innerWEdge));
  const topJoint = max(
    smoothstep(0.03, 0.0, fract(positionWorld.x.mul(0.5)).min(fract(positionWorld.x.mul(0.5)).oneMinus())),
    smoothstep(0.03, 0.0, fract(positionWorld.z.mul(0.5)).min(fract(positionWorld.z.mul(0.5)).oneMinus())),
  );
  const topNoise = mx_noise_float(positionWorld.xz.mul(0.65)).mul(0.18).add(0.91);
  const top = new THREE.Color(WALLS.topColor);
  const edgeCol = new THREE.Color(WALLS.edgeColor);
  const slabCol = vec3(top.r, top.g, top.b)
    .mul(topNoise)
    .mul(float(1).sub(topJoint.mul(0.45)))
    .mul(float(1).sub(innerLine.mul(0.35)));
  const topColor = mix(slabCol, vec3(edgeCol.r, edgeCol.g, edgeCol.b), edge);

  // Syd Mead / Blade Runner recessed flickering neon conduit strip along wall mid-line (y ~ 1.45 m).
  const stripBand = smoothstep(0.055, 0.012, y.sub(1.45).abs()).mul(side);
  const segNoise = mx_noise_float(vec2(wuv.x.mul(0.55).floor(), positionWorld.z.mul(0.35)))
    .mul(0.5)
    .add(0.5);
  const segOn = smoothstep(0.56, 0.62, segNoise);
  const flick = smoothstep(
    0.15,
    0.85,
    mx_noise_float(vec2(u.time.mul(6.5), segNoise.mul(31.7)))
      .mul(0.5)
      .add(0.5),
  );
  const stripCol = mix(vec3(0.0, 0.94, 1.0), vec3(1.0, 0.68, 0.24), smoothstep(0.72, 0.82, segNoise));
  const stripGlow = stripCol
    .mul(stripBand)
    .mul(segOn)
    .mul(flick.mul(0.6).add(0.4))
    .mul(detail ? 1.35 : 0);

  mat.colorNode = vec4(mix(sideColor, topColor, isTop), 1);
  mat.emissiveNode = vec3(edgeCol.r, edgeCol.g, edgeCol.b).mul(edge.mul(isTop).mul(0.26)).add(stripGlow);
  mat.roughnessNode = mix(mix(orm.g.mul(0.95), float(0.35), streak), float(0.72), isTop);
  mat.metalnessNode = float(0);
  mat.aoNode = mix(orm.r, float(1), isTop).mul(float(1).sub(relief.mul(0.5)));
  mat.normalNode = normalMap(texture(maps.normal, uvT), vec2(1.1, 1.1).mul(side));

  // Line-of-sight dither fade; the base stays solid so the floor plan reads.
  const fade = lineOfSightFade(positionWorld, cameraPosition, u.focus, WALLS.fadeInner, WALLS.fadeOuter).mul(
    smoothstep(0.25, 1.0, y),
  );
  mat.maskNode = ditherKeep(fade.mul(0.88));
  mat.maskShadowNode = bool(true);
  return mat;
}

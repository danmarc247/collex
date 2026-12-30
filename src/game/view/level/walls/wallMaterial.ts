/**
 * Grounded brutalist PBR hexagonal wall material (zero waving shader slop, zero transparency).
 *
 * Vertical wall sides only — ceiling caps are split into a dedicated position-only unlit mesh
 * (`createWallCapMaterial`) so pure-black void pixels never execute PBR lighting, noise, or shadow PCF.
 *
 * Scanned CC0 concrete/metal walls with:
 *  - heavy oil-soaked base plinth & floor-contact AO,
 *  - 60/120-degree hex corner AO and crisp architectural coping reveal below the ceiling,
 *  - subtle vertical rainwater runoff streaks (darkened albedo + damp specular sheen),
 *  - wear per tileset from `wallWear.ts` (runs, chips, damp, scuffs, pencil),
 *  - restrained Sector I `wallMode` architectural trim (`corroded_conduit`, `cellular_media`,
 *    `cyanotype_wall`, `waterfall_projection`).
 */
import {
  attribute,
  cameraPosition,
  float,
  floor,
  fract,
  min,
  mix,
  mod,
  mx_noise_float,
  normalMap,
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
import type { FloatNode, Vec2Node, Vec3Node } from '../../../../engine/fx';
import { tintedAlbedo } from '../../../../engine/materials';
import {
  createBrushedMetalWearNode,
  createVoronoiCracksNode,
} from '../../../../engine/materials/tslTextures';
import { HEX_R } from '../../../../sim/core';
import type { Level } from '../../../../sim/level';
import { getPuddleNoiseLut, sampleFloorMask } from '../floor/floorMask';
import { applyWallPattern } from '../harmony/patternDetail';
import { WEAR_BALANCE } from '../harmony/wearBalance';
import { SURFACE_WEAR } from '../harmony/wearTable';
import type { TilesetSpec } from '../tilesets';
import { WALLS } from '../tuning';
import { wearWall } from './wallWear';

function isTestSearch(): boolean {
  const search = typeof globalThis !== 'undefined' ? globalThis.location?.search : '';
  return typeof search === 'string' && new URLSearchParams(search).get('test') === '1';
}

const lin = (hex: number) => new THREE.Color(hex);
const v3 = (c: THREE.Color) => vec3(c.r, c.g, c.b);
/** Falling smoothstep that keeps edge0 < edge1 (required by GLSL ES 3.0 and WGSL). */
const revSmooth = (lo: number, hi: number, x: FloatNode): FloatNode => float(1).sub(smoothstep(lo, hi, x));

/** Chevrons on the crystal walls: lowest point and height in metres, colour of the point, strength. */
const CHEVRON = { from: 1.4, height: 1.35, tip: 0xffb347, light: 0.5 } as const;

/** The floor of the level, as the walls need it. */
export interface WallFoot {
  readonly mask: THREE.DataTexture;
  readonly level: Pick<Level, 'w' | 'h'>;
}

/** Where there has to be floor before a face: shares of the way on which a wall 3.2 m high hides what lies behind it. */
const FOOT = { shares: [0.2, 0.45, 0.7, 0.95], wall: 3.2, most: 2.7 } as const;

/**
 * 1 where the camera sees a wall face down to its foot, 0 where the black top of the next wall hides it. Lit, the
 * rest of such a face looks like a loose splinter lying on that top, so it goes black with it.
 */
function footInSight({ mask, level }: WallFoot): FloatNode {
  const towards = cameraPosition.xz.sub(positionWorld.xz);
  const long = towards.length();
  const hides = long.mul(FOOT.wall).div(cameraPosition.y.max(1)).min(FOOT.most);
  const step = towards.div(long.max(0.001)).mul(hides);
  let open: FloatNode = float(1);
  for (const share of FOOT.shares)
    open = min(open, sampleFloorMask(mask, level, positionWorld.xz.add(step.mul(share))).r) as FloatNode;
  return smoothstep(0.35, 0.8, open) as unknown as FloatNode;
}

/** Unlit solid ceiling-cap material: `#000000` (or high-key `bgColor` in Sector IV `whiteMode`). */
export function createWallCapMaterial(tileset?: TilesetSpec): THREE.MeshBasicNodeMaterial {
  const isWhite = tileset?.whiteMode ?? false;
  const voidV = v3(lin(isWhite && tileset ? tileset.bgColor : 0x000000));
  const mat = new THREE.MeshBasicNodeMaterial();
  mat.name = `walls-cap-${tileset?.id ?? 'default'}`;
  mat.fog = false;
  mat.depthWrite = true;
  mat.colorNode = vec4(voidV, 1);
  mat.outputNode = vec4(voidV, 1);
  return mat;
}

export function createWallMaterial(
  maps: SurfaceMaps,
  detail: boolean,
  tileset?: TilesetSpec,
  testMode?: boolean,
  foot?: WallFoot,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = `walls-${tileset?.id ?? 'default'}`;
  const isWhite = tileset?.whiteMode ?? false;
  const wallMode = tileset?.wallMode;
  const inTestMode = testMode ?? isTestSearch();
  const noiseLut = inTestMode ? null : getPuddleNoiseLut();

  /**
   * 2D signed noise in `[-1, 1]`. Under `?test=1`, keeps exact runtime `mx_noise_float` for
   * bit-identical golden screenshots; in live play, samples the shared 256x256 tileable LUT
   * (`floor-puddle-lut-256`, 0 extra VRAM) normalized to ~1 cycle per coordinate unit.
   */
  const wallNoise = (coord: Vec2Node, channel: 'r' | 'g' | 'b' = 'b'): FloatNode => {
    if (!noiseLut) return mx_noise_float(coord) as unknown as FloatNode;
    const uvScale = channel === 'r' ? 1 / 6 : channel === 'g' ? 1 / 2 : 1 / 5;
    const lut = texture(noiseLut, coord.mul(uvScale));
    return lut[channel].mul(2).sub(1) as unknown as FloatNode;
  };

  const y = positionWorld.y;
  const wuv = uv();
  const uvT = wuv.div(maps.tile);
  const expose = attribute('aExpose', 'vec4');
  const vNorm = expose.x; // 0 at floor -> 1 at ceiling lip
  const uEdge = expose.y; // 0..1 across each hex face

  // 1. Scanned concrete/industrial PBR base.
  let base = tintedAlbedo(
    maps.color,
    uvT,
    lin(tileset?.wallTint ?? WALLS.tint),
    wallMode === 'vellum_ink' ? 1 : isWhite ? 0.25 : 0.9,
  );
  const orm = texture(maps.orm, uvT);
  let ormRough = orm.g.mul(0.92).clamp(0.32, 1);

  if (detail && !isWhite) {
    // Subtle micro-wear on dark brutalist walls (brushed metal oxidation vs concrete voronoi seams).
    const useMetalWear =
      wallMode === 'corroded_conduit' || wallMode === 'ferrofluid_iron' || wallMode === 'scanline_monolith';
    const wear = useMetalWear
      ? createBrushedMetalWearNode({
          position: positionWorld as unknown as Vec3Node,
          scale: 1.5,
          baseColor: tileset?.wallTint ?? WALLS.tint,
          wearColor: 0x3a2016,
          corrosionAmount: -0.35,
          iterations: 3,
          wetness: 0.45,
        })
      : createVoronoiCracksNode({
          position: positionWorld as unknown as Vec3Node,
          scale: 1.2,
          baseColor: tileset?.wallTint ?? WALLS.tint,
          wearColor: 0x07090c,
          reticulation: 4.0,
          crackStrength: 0.24,
          wetness: 0.55,
        });
    base = mix(base, wear.colorNode, 0.11);
    ormRough = mix(ormRough, wear.roughnessNode, 0.12);
  }

  // 2. Brutalist plinth curb (y < 0.34 m), floor-contact AO, and hex corner AO.
  const bottomAo = smoothstep(0, 0.85, y).mul(0.5).add(0.5);
  const plinth = revSmooth(0.28, 0.36, y);
  const plinthShade = mix(float(1), float(isWhite ? 0.92 : 0.7), plinth);
  const cornerDist = min(uEdge, float(1).sub(uEdge));
  const cornerAo = smoothstep(0, 0.14, cornerDist)
    .mul(isWhite ? 0.08 : 0.24)
    .add(isWhite ? 0.92 : 0.76);

  // 3. Macro weathering grime + vertical rainwater runoff streaks (ref-05, ref-06, ref-12).
  const grime = wallNoise(vec2(wuv.x.mul(0.62), y.mul(0.22)) as unknown as Vec2Node, 'b')
    .mul(isWhite ? 0.06 : 0.18)
    .add(isWhite ? 0.97 : 0.84);
  const rainStreak = isWhite
    ? float(0)
    : smoothstep(0.15, 0.65, wallNoise(vec2(wuv.x.mul(2.4), y.mul(0.18)) as unknown as Vec2Node, 'r'))
        .mul(smoothstep(0.15, 0.95, vNorm))
        .mul(WALLS.streaks);

  // 4. Recessed horizontal concrete formwork seam & coping reveal just below the #000000 ceiling.
  const formworkJoint = revSmooth(0.008, 0.028, y.sub(1.68).abs()).mul(isWhite ? 0.18 : 0.48);
  const copingShadow = smoothstep(0.9, 0.99, vNorm).mul(isWhite ? 0.12 : 0.45);
  const copingRim = revSmooth(0.006, 0.025, vNorm.sub(0.945).abs()).mul(isWhite ? 0.78 : 0.22);

  const edgeCol = v3(lin(tileset?.wallEdgeTint ?? WALLS.edgeColor));
  const priCol = v3(lin(tileset?.primaryAccent ?? 0x18e0d0));
  const secCol = v3(lin(tileset?.secondaryAccent ?? 0xff2442));

  let sideColor: Vec3Node = base
    .mul(bottomAo)
    .mul(plinthShade)
    .mul(cornerAo)
    .mul(grime)
    .mul(float(1).sub(rainStreak.mul(0.32)))
    .mul(float(1).sub(formworkJoint))
    .mul(float(1).sub(copingShadow));

  // Subtle chamfer highlight along the ceiling coping rim so hex walls pop cleanly against #000000.
  sideColor = mix(sideColor, edgeCol, copingRim);

  let sideRough: FloatNode = ormRough;
  // Damp plinth splash-back and vertical rainwater streaks catch specular glints from sodium/neon lights.
  sideRough = mix(sideRough, float(0.22), plinth.mul(isWhite ? 0.1 : 0.55));
  sideRough = mix(sideRough, float(0.26), rainStreak.mul(0.7));

  let sideEmissive: Vec3Node = vec3(0, 0, 0);

  // 5. Restrained Sector I architectural wall treatments (physical brutalism, zero neon slop).
  if (wallMode === 'corroded_conduit') {
    // Corroded Noir (ref-05, ref-12): oxidized rust drip below formwork joint + decayed conduit stripe.
    const rustDrip = smoothstep(1.15, 1.68, y)
      .mul(step(y, 1.68))
      .mul(smoothstep(0.05, 0.55, wallNoise(vec2(wuv.x.mul(1.8), y.mul(0.9)) as unknown as Vec2Node, 'r')));
    sideColor = mix(sideColor, v3(lin(0x3a2016)), rustDrip.mul(0.36));
    const breakMask = smoothstep(
      -0.15,
      0.25,
      wallNoise(vec2(wuv.x.mul(0.85), float(2.1)) as unknown as Vec2Node, 'b'),
    );
    const conduitLine = revSmooth(0.006, 0.026, y.sub(1.12).abs()).mul(breakMask);
    sideColor = mix(sideColor, secCol.mul(0.42), conduitLine.mul(0.65));
    if (detail) sideEmissive = secCol.mul(conduitLine).mul(0.16);
  } else if (wallMode === 'cellular_media') {
    // Sub-Deck Media (ref-31): matte ochre parking-deck safety stripe + recessed upper telemetry slits.
    const safetyBand = revSmooth(0.0, 0.02, y.sub(0.94).abs().sub(0.09));
    const wear = wallNoise(vec2(wuv.x.mul(3.1), y.mul(3.1)) as unknown as Vec2Node, 'r')
      .mul(0.35)
      .add(0.65);
    sideColor = mix(sideColor, v3(lin(0x8a6420)).mul(wear), safetyBand.mul(0.55));
    const upperBand = smoothstep(1.82, 1.88, y).mul(revSmooth(2.32, 2.38, y));
    const cellU = fract(wuv.x.mul(1.4));
    const cellSlit = smoothstep(0.08, 0.14, cellU)
      .mul(revSmooth(0.86, 0.92, cellU))
      .mul(upperBand);
    const cellActive = smoothstep(
      0.12,
      0.42,
      wallNoise(vec2(wuv.x.mul(0.45), float(4.3)) as unknown as Vec2Node, 'b'),
    );
    sideColor = mix(sideColor, priCol.mul(0.35), cellSlit.mul(cellActive).mul(0.4));
    if (detail) sideEmissive = priCol.mul(cellSlit).mul(cellActive).mul(0.22);
  } else if (wallMode === 'cyanotype_wall') {
    // Cyanotype Vault (ref-33): crisp chalk-white polygonal formwork seams on deep Prussian-blue concrete.
    const hSeamA = revSmooth(0.006, 0.024, y.sub(1.18).abs());
    const hSeamB = revSmooth(0.006, 0.024, y.sub(2.36).abs());
    const vSeam = revSmooth(0.008, 0.04, cornerDist);
    const chalkSeam = hSeamA.add(hSeamB).add(vSeam.mul(0.7)).clamp(0, 1);
    sideColor = mix(sideColor, edgeCol, chalkSeam.mul(0.62));
  } else if (wallMode === 'waterfall_projection') {
    // Outpost-04 Projection Sanctuary (ref-16): dark architectural mullions + subtle cyan louver slits.
    const rib = revSmooth(0.02, 0.08, fract(wuv.x.mul(1.6)).sub(0.5).abs());
    sideColor = sideColor.mul(float(1).sub(rib.mul(0.28)));
    const louverBand = smoothstep(0.55, 0.7, y).mul(revSmooth(2.45, 2.65, y));
    const louverSlit = revSmooth(0.005, 0.022, fract(wuv.x.mul(0.8)).sub(0.5).abs()).mul(louverBand);
    if (detail) sideEmissive = priCol.mul(louverSlit).mul(0.14);
  } else if (wallMode === 'prism_crystal' && maps.emissive) {
    // Polarized Prism (ref-38): every third face may carry a chevron, turquoise with an amber point.
    // It stands still and stays above 1.4 m: marks that glow on the floor or flash announce attacks.
    const up = y.sub(CHEVRON.from).div(CHEVRON.height);
    const mask = texture(maps.emissive, vec2(uEdge, up.clamp(0, 1))).r;
    const third = step(mod(floor(wuv.x.div(HEX_R).add(0.001)), 3), 0.5);
    const group = smoothstep(-0.1, 0.3, wallNoise(positionWorld.xz.mul(0.16) as unknown as Vec2Node, 'b'));
    const hue = mix(priCol, v3(lin(CHEVRON.tip)), smoothstep(0.64, 0.76, up));
    sideEmissive = hue.mul(mask).mul(third).mul(group).mul(CHEVRON.light);
  } else {
    // Default datum line for Sectors II-V walls.
    const datumLine = revSmooth(0.008, 0.032, y.sub(1.15).abs()).mul(0.14);
    if (detail) sideEmissive = secCol.mul(datumLine);
  }

  let baseNormal = texture(maps.normal, uvT).rgb;
  if (detail && tileset && !inTestMode) {
    const worn = wearWall(
      { color: sideColor, rough: sideRough },
      SURFACE_WEAR[tileset.id].wall,
      wuv as unknown as Vec2Node,
      uEdge as unknown as FloatNode,
    );
    const [r, g, b] = WEAR_BALANCE[tileset.id].wall;
    sideColor = worn.color.mul(vec3(r, g, b)) as Vec3Node;
    sideRough = worn.rough;
    const pat = applyWallPattern(mat, tileset.id, wuv as unknown as Vec2Node, sideColor, sideRough);
    sideColor = pat.color;
    sideRough = pat.rough;
    if (pat.normalSlope) {
      baseNormal = vec3(baseNormal.xy.add(pat.normalSlope).clamp(0.02, 0.98), baseNormal.z);
    }
  }

  mat.colorNode = vec4(sideColor, 1);
  mat.emissiveNode = sideEmissive;
  // Relief follows the scanned colour and ORM even when one repeat spans several metres.
  mat.normalNode = normalMap(baseNormal, vec2(1.15));
  mat.roughnessNode = sideRough;
  // Crystal colours its reflections; without that the lamp paints its walls grey.
  mat.metalnessNode = orm.b.mul(wallMode === 'prism_crystal' ? 0.9 : 0.24);
  mat.aoNode = orm.r.max(float(0.2));
  mat.outputNode = foot && !inTestMode ? vec4(output.rgb.mul(footInSight(foot)), output.a) : output;
  return mat;
}

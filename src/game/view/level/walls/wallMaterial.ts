/**
 * Wall material: one node material for every wall part (aPart, see wallGeometry.PART).
 *
 * - FACE: poured concrete scan (anti-tiled on detailed tiers, exaggerated contrast, strong
 *   normals) on a 2.4 x 1.2 m formwork panel grid with seams and tie holes, grime toward the
 *   base, wet drip stains running down from the cap. Each panel rolls a decoration: a lit
 *   window slot (warm or cyan interior with blinds and fake depth), a cluster of weathered
 *   posters, a painted lower band with chipped edge, or a stencilled code from the atlas.
 * - PLINTH: dark painted base, scuffed. CAP: dark metal coping whose top carries a faint cold
 *   rim light so the layout reads from above. TOP: near-black slab with a few wet patches.
 * - BACK: the reverse of the film set: raw plywood sheets on studs and noggins, stencilled
 *   set numbers, fading into the dark below the floor line. SKIRT: steel truss under the floor.
 * Line-of-sight fade dissolves anything between the camera and the player (screen-door).
 */
import {
  attribute,
  bool,
  cameraPosition,
  float,
  floor,
  fract,
  max,
  min,
  mix,
  normalize,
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
import { hash12, hash22 } from '../../../../engine/fx/hash';
import { lineOfSightFade } from '../../../../engine/fx/lineOfSight';
import { sampleNoise } from '../../../../engine/fx/noiseTexture';
import type { FloatNode, Vec3Node } from '../../../../engine/fx/tsl';
import { antiTiledScan } from '../../../../engine/materials/antiTile';
import { parallaxUv } from '../../../../engine/materials/parallax';
import { normaliseAlbedo } from '../../../../engine/materials/surfaceTint';
import { sampleAtlasTile } from '../floor/decalSampler';
import { GLYPHS, TILE } from '../kit/atlas';
import { WALLS } from '../tuning';
import type { LevelUniforms } from '../uniforms';
import { PART } from './wallGeometry';

const rgb = (hex: number): Vec3Node => {
  const c = new THREE.Color(hex);
  return vec3(c.r, c.g, c.b);
};
const is = (id: FloatNode, n: number): FloatNode => step(id.sub(n).abs(), float(0.5));
const box = (
  x: FloatNode,
  y: FloatNode,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  soft = 0.004,
): FloatNode =>
  smoothstep(x0 - soft, x0 + soft, x)
    .mul(smoothstep(x1 + soft, x1 - soft, x))
    .mul(smoothstep(y0 - soft, y0 + soft, y))
    .mul(smoothstep(y1 + soft, y1 - soft, y));

/** Pick one of several colours by a 0..1 key. */
function pick(key: FloatNode, hexes: readonly number[]): Vec3Node {
  let out: Vec3Node = rgb(hexes[0] ?? 0);
  for (let i = 1; i < hexes.length; i++) out = mix(out, rgb(hexes[i] ?? 0), step(i / hexes.length, key));
  return out;
}

export function createWallMaterial(
  maps: SurfaceMaps,
  plywood: SurfaceMaps,
  atlas: THREE.Texture,
  u: LevelUniforms,
  detail: boolean,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = 'walls';
  const part = attribute('aPart', 'float');
  const isFace = is(part, PART.FACE);
  const isTop = is(part, PART.TOP);
  const isCap = is(part, PART.CAP);
  const isPlinth = is(part, PART.PLINTH);
  const isBack = is(part, PART.BACK);
  const isSkirt = is(part, PART.SKIRT);
  const y = positionWorld.y;
  const wuv = uv();
  const along = wuv.x;
  let uvT = wuv.div(maps.tile);
  let cavity: FloatNode = float(1);
  if (detail && maps.height) {
    const nW = normalLocal;
    const toEye = normalize(cameraPosition.sub(positionWorld));
    const vN = toEye.dot(nW).max(0.3);
    const par = parallaxUv(
      maps.height,
      uvT,
      vec2(toEye.dot(vec3(nW.z.abs(), 0, nW.x.abs())), toEye.y).div(vN),
      WALLS.parallax,
    );
    uvT = par.uv;
    cavity = mix(float(WALLS.cavity), float(1), smoothstep(0.15, 0.7, par.height));
  }

  // Concrete scan.
  const scan = antiTiledScan(maps, uvT, { breakup: detail, salt: 2, maskScale: 3 });
  const concrete = normaliseAlbedo(scan.color, maps.color, new THREE.Color(WALLS.tint), WALLS.contrast);

  // Panel grid and per-panel decoration roll.
  const n = normalLocal;
  const plane = positionWorld.x.mul(n.x.abs()).add(positionWorld.z.mul(n.z.abs()));
  const side = n.x.add(n.z.mul(2)); // distinct per facing
  const pIndex = floor(along.div(WALLS.panelWidth));
  const ph = hash22(vec2(pIndex.add(side.mul(31.7)), floor(plane.mul(2)).add(0.5)));
  const lx = fract(along.div(WALLS.panelWidth)).mul(WALLS.panelWidth);
  const pu = fract(along.div(WALLS.panelWidth));
  const pv = fract(y.div(WALLS.panelHeight));
  const seam = max(
    smoothstep(0.008, 0.0, min(pu, pu.oneMinus())),
    smoothstep(0.014, 0.0, min(pv, pv.oneMinus())).mul(step(0.35, y)),
  );
  const tu = fract(along.div(0.6)).sub(0.5);
  const tv = fract(y.div(0.6)).sub(0.5);
  const tie = smoothstep(0.045, 0.025, vec2(tu, tv).length());

  const capY = float(WALLS.height - WALLS.capHeight);
  const r = ph.x;
  const wShare = WALLS.windowShare;
  const pShare = wShare + WALLS.posterShare;
  const bShare = pShare + WALLS.paintBandShare;
  const sShare = bShare + WALLS.stencilShare;
  const hasWindow = step(r, float(wShare));
  const hasPoster = step(float(wShare), r).mul(step(r, float(pShare)));
  const hasBand = step(float(pShare), r).mul(step(r, float(bShare)));
  const hasStencil = step(float(bShare), r).mul(step(r, float(sShare)));

  // Grime, splash-back, drips.
  const grime = mix(float(1 - WALLS.grime), float(1), smoothstep(0.1, 1.2, y));
  const splash = smoothstep(0.62, 0.8, sampleNoise(vec2(along.mul(1.7), y.mul(1.7))).a).mul(
    smoothstep(0.9, 0.3, y),
  );
  const dripN = sampleNoise(vec2(along.mul(0.55), y.mul(0.035).add(along.mul(0.013)))).r;
  const dripLen = sampleNoise(vec2(along.mul(0.21), 0.37)).g;
  const drip = smoothstep(0.55, 0.75, dripN)
    .mul(smoothstep(capY.sub(dripLen.mul(2.4)).sub(0.2), capY, y))
    .mul(WALLS.streaks);

  // Painted lower band with a chipped edge.
  const bandTop = ph.y.mul(0.35).add(0.85);
  const chip = sampleNoise(vec2(along.mul(2.3), y.mul(2.3)))
    .r.sub(0.5)
    .mul(0.18);
  const band = hasBand.mul(smoothstep(bandTop.add(chip).add(0.01), bandTop.add(chip), y));
  const bandCol = pick(ph.y, WALLS.bandColors).mul(
    sampleNoise(vec2(along.mul(0.8), y))
      .r.mul(0.4)
      .add(0.8),
  );

  // Posters: up to two overlapping sheets, inks from the palette, torn and washed out.
  const px0 = ph.y.mul(0.5).add(0.25);
  const pxA = lx.sub(px0);
  const inA = box(pxA, y, 0, 0.62, 0.95, 1.82);
  const pxB = lx.sub(px0).sub(0.5);
  const inB = box(pxB, y.add(0.12), 0, 0.55, 0.95, 1.72).mul(step(0.5, ph.x.mul(7.3).fract()));
  const tearN = sampleNoise(vec2(along.mul(3.1), y.mul(3.1))).r;
  const torn = smoothstep(0.25, 0.32, tearN);
  const pk = hash12(vec2(pIndex, plane.mul(3).floor()));
  const inkA = pick(pk, WALLS.posterInks);
  const inkB = pick(fract(pk.mul(3.7)), WALLS.posterInks);
  const inkC = pick(fract(pk.mul(9.1)), WALLS.posterInks);
  const printA = mix(
    inkA,
    inkB,
    box(pxA, y, 0.06, 0.56, 1.35, 1.74).max(
      box(pxA, fract(y.mul(18)), 0.06, 0.45, 0.0, 0.45).mul(box(pxA, y, 0, 1, 1.0, 1.25)),
    ),
  );
  const printB = mix(inkC, inkA, smoothstep(0.48, 0.52, fract(pxB.mul(2.6).add(y.mul(1.3)))));
  const posterMask = max(inA, inB).mul(torn).mul(hasPoster);
  const posterCol = mix(printA, printB, inB).mul(0.75).mul(drip.mul(0.5).oneMinus());

  // Stencil code from the atlas: a letter and two digits.
  const sx = lx.sub(0.55).div(0.42);
  const glyphI = floor(sx);
  const inStencil = box(sx, y, 0, 3, 1.25, 1.67, 0.01).mul(hasStencil);
  const gh = hash12(vec2(pIndex.add(glyphI.mul(3.3)), plane));
  const letter = float(TILE.GLYPH0 + 10).add(floor(gh.mul(GLYPHS.length - 11)));
  const digit = float(TILE.GLYPH0).add(floor(gh.mul(10)));
  const glyphId = mix(digit, letter, step(glyphI, float(0.5)));
  const gs = sampleAtlasTile(
    atlas,
    glyphId,
    vec2(fract(sx), y.sub(1.25).div(0.42).oneMinus()),
    vec2(along, y).mul(2.4),
  );
  const stencil = gs.r.mul(inStencil).mul(smoothstep(0.2, 0.45, tearN.add(0.2)));

  // Window slot: frame, glass, interior with blinds and fake depth.
  const wx0 = 0.6;
  const wx1 = 1.8;
  const wy0 = 1.05;
  const wy1 = 2.05;
  const frame = box(lx, y, wx0 - 0.06, wx1 + 0.06, wy0 - 0.08, wy1 + 0.06).mul(hasWindow);
  const glass = box(lx, y, wx0, wx1, wy0, wy1).mul(hasWindow);
  const V = normalize(cameraPosition.sub(positionWorld));
  const tangent = vec3(n.z.abs(), 0, n.x.abs());
  const vIn = V.dot(n).max(0.15);
  const depth = 1.4;
  const ix = lx.sub(V.dot(tangent).div(vIn).mul(depth));
  const iy = y.sub(V.y.div(vIn).mul(depth));
  const room = smoothstep(0.2, 1.4, iy.sub(0.4))
    .mul(0.6)
    .add(0.4)
    .mul(
      smoothstep(0.25, 0.0, fract(ix.div(1.2)).sub(0.5).abs())
        .mul(0.5)
        .add(0.5),
    );
  const shelf = box(fract(ix.div(1.7)).mul(1.7), iy, 0.3, 1.0, 0.9, 1.0, 0.02);
  const blindsOpen = ph.y.mul(0.8).add(0.1);
  const blinds = step(fract(y.mul(16)), float(0.55)).mul(step(blindsOpen.mul(wy1 - wy0).add(wy0), y));
  const warm = step(0.3, fract(ph.x.mul(13.7)));
  const winCol = mix(rgb(WALLS.windowCold), rgb(WALLS.windowWarm), warm);
  const life = sampleNoise(vec2(pIndex.mul(0.31), u.airTime.mul(0.02)))
    .r.mul(0.5)
    .add(0.6);
  const interior = winCol
    .mul(room.mul(float(1).sub(shelf.mul(0.8))))
    .mul(float(1).sub(blinds.mul(0.75)))
    .mul(life)
    .mul(WALLS.windowGain);

  // Compose the face.
  let face: Vec3Node = concrete
    .mul(cavity)
    .mul(grime)
    .mul(float(1).sub(drip.mul(0.55)))
    .mul(float(1).sub(seam.mul(0.55)))
    .mul(float(1).sub(tie.mul(0.6)))
    .mul(float(1).sub(splash.mul(0.35)));
  face = mix(face, bandCol.mul(grime), band);
  face = mix(face, posterCol, posterMask);
  face = mix(face, rgb(0xb8b4a8).mul(0.55), stencil);
  face = mix(face, rgb(0x0b0d10), frame);
  face = mix(face, vec3(0.01, 0.012, 0.016), glass);

  // Other parts.
  const lum = scan.color
    .dot(vec3(0.299, 0.587, 0.114))
    .mul(2.2)
    .add(0.4);
  const plinthCol = rgb(WALLS.plinthColor)
    .mul(lum)
    .mul(float(1).sub(splash.mul(0.4)));
  const capCol = rgb(WALLS.capColor).mul(lum.mul(0.4).add(0.7));
  const topWet = smoothstep(0.58, 0.66, sampleNoise(positionWorld.xz.div(9)).r);
  const topCol = rgb(WALLS.topColor).mul(lum).mul(topWet.mul(0.5).oneMinus());

  // Plywood back: sheets on studs, set numbers, dropping into the dark.
  const plyUv = wuv.div(plywood.tile);
  const plyRaw = texture(plywood.color, plyUv).rgb;
  const ply = normaliseAlbedo(plyRaw, plywood.color, new THREE.Color(WALLS.backTint), 1.2);
  const studU = fract(along.div(0.6));
  const stud = smoothstep(0.0, 0.01, studU).mul(smoothstep(0.1, 0.09, studU));
  const sheet = smoothstep(0.012, 0.0, min(fract(along.div(1.22)), fract(along.div(1.22)).oneMinus())).max(
    smoothstep(0.012, 0.0, fract(y.div(2.44).add(0.4)).sub(0.5).abs().sub(0.49).abs()),
  );
  const nog = box(fract(y.div(1.2)), float(0.5), 0.0, 0.07, 0, 1, 0.005);
  const backSet = box(fract(along.div(9.6)).mul(9.6), y, 3.0, 4.26, 1.3, 1.72, 0.01);
  const setGlyph = sampleAtlasTile(
    atlas,
    float(TILE.GLYPH0).add(
      floor(hash12(vec2(floor(along.div(9.6)).add(floor(along.div(0.42))), plane)).mul(10)),
    ),
    vec2(fract(along.div(0.42)), y.sub(1.3).div(0.42).oneMinus()),
    vec2(along, y).mul(2.4),
  ).r.mul(backSet);
  const drop = smoothstep(-WALLS.backDrop, 0.6, y);
  const back = ply
    .mul(float(1).sub(sheet.mul(0.6)))
    .mul(mix(float(1), float(1.35), max(stud, nog)))
    .mul(float(1).sub(setGlyph.mul(0.7)))
    .mul(drop.mul(drop));
  const trussA = smoothstep(0.03, 0.0, fract(along.add(y)).sub(0.5).abs());
  const trussB = smoothstep(0.03, 0.0, fract(along.sub(y)).sub(0.5).abs());
  const skirt = rgb(WALLS.skirtColor).mul(max(trussA, trussB).mul(2.5).add(0.5)).mul(drop);

  const albedo = face
    .mul(isFace)
    .add(plinthCol.mul(isPlinth))
    .add(capCol.mul(isCap))
    .add(topCol.mul(isTop))
    .add(back.mul(isBack))
    .add(skirt.mul(isSkirt));
  mat.colorNode = vec4(albedo, 1);

  // Roughness and metalness.
  const faceRough = mix(scan.orm.g.mul(0.95), float(0.28), drip)
    .mul(mix(float(1), float(0.55), posterMask))
    .mul(mix(float(1), float(0.05), glass));
  const rough = faceRough
    .mul(isFace)
    .add(float(0.75).mul(isPlinth))
    .add(float(0.38).mul(isCap))
    .add(mix(float(0.9), float(0.06), topWet).mul(isTop))
    .add(float(0.85).mul(isBack))
    .add(float(0.5).mul(isSkirt));
  mat.roughnessNode = rough.clamp(0.03, 1);
  mat.metalnessNode = isCap.mul(0.65).add(isSkirt.mul(0.7)).add(frame.mul(isFace).mul(0.6));
  mat.aoNode = mix(scan.orm.r, float(1), isTop.add(isCap)).mul(float(1).sub(seam.mul(0.3).mul(isFace)));

  // Emissive: window interiors and the cold rim on the cap.
  const capTop = isCap.mul(step(0.5, normalLocal.y));
  const rim = rgb(WALLS.rimColor).mul(capTop.mul(WALLS.rimGain).add(isCap.mul(WALLS.rimGain * 0.15)));
  mat.emissiveNode = interior.mul(glass).mul(isFace).add(rim);

  // Normals: concrete for faces, plinth and top; plywood for backs; flat for caps and glass.
  const plyN = texture(plywood.normal, plyUv);
  const conN = vec3(scan.normal.x, scan.normal.y, scan.normal.z).mul(0.5).add(0.5);
  const texel = mix(conN, plyN.xyz, isBack);
  const strength = mix(float(WALLS.normalScale), float(1.2), isBack)
    .mul(float(1).sub(isCap))
    .mul(float(1).sub(glass.mul(isFace)))
    .mul(float(1).sub(isSkirt));
  mat.normalNode = normalMap(texel, vec2(strength, strength));

  // Line-of-sight dither fade; the base stays solid so the floor plan reads.
  const fade = lineOfSightFade(positionWorld, cameraPosition, u.focus, WALLS.fadeInner, WALLS.fadeOuter).mul(
    smoothstep(0.25, 1.0, y),
  );
  mat.maskNode = ditherKeep(fade.mul(0.88));
  mat.maskShadowNode = bool(true);
  return mat;
}

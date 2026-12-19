/**
 * Regional hex wall material: adapts completely to the active TilesetSpec (14 distinct architectural
 * looks grounded in style-refs/) while preserving line-of-sight dither cutout for walls hiding K-04.
 */
import {
  attribute,
  bool,
  cos,
  float,
  fract,
  max,
  mix,
  mx_noise_float,
  normalLocal,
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
import { ditherKeep } from '../../../../engine/fx/dither';
import type { FloatNode, Vec3Node } from '../../../../engine/fx/tsl';
import { tintedAlbedo } from '../../../../engine/materials/surfaceTint';
import type { TilesetSpec } from '../tilesets';
import { WALLS } from '../tuning';
import type { LevelUniforms } from '../uniforms';

/**
 * 1 when the world point lies in the camera-to-focus corridor (close to the focus and on the
 * camera side of it), 0 elsewhere.
 */
function occluding(wp: Vec3Node, u: LevelUniforms): FloatNode {
  const toCam = vec2(sin(u.azimuth), cos(u.azimuth));
  const rel = vec2(wp.x.sub(u.focus.x), wp.z.sub(u.focus.z));
  const ahead = rel.dot(toCam);
  const across = rel.x.mul(toCam.y).sub(rel.y.mul(toCam.x)).abs();
  const inFront = smoothstep(float(0.3), float(WALLS.fadeInner), ahead).mul(
    smoothstep(float(WALLS.fadeOuter + 1.5), float(WALLS.fadeOuter), ahead),
  );
  const narrow = smoothstep(float(WALLS.fadeOuter), float(WALLS.fadeInner), across);
  return inFront.mul(narrow).mul(step(float(WALLS.focusHeight * 0.55), wp.y));
}

export function createWallMaterial(
  maps: SurfaceMaps,
  u: LevelUniforms,
  detail: boolean,
  tileset?: TilesetSpec,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = `walls-${tileset?.id ?? 'default'}`;
  const y = positionWorld.y;
  const isTop = step(0.5, normalLocal.y);
  const side = float(1).sub(isTop);
  const wuv = uv();
  const uvT = wuv.div(maps.tile);

  const tint = new THREE.Color(tileset?.wallTint ?? WALLS.tint);
  const prim = new THREE.Color(tileset?.primaryAccent ?? 0xffffff);
  const sec = new THREE.Color(tileset?.secondaryAccent ?? 0xff2442);
  const primV = vec3(prim.r, prim.g, prim.b);
  const secV = vec3(sec.r, sec.g, sec.b);

  const base = tintedAlbedo(maps.color, uvT, tint, tileset?.whiteMode ? 0.45 : WALLS.contrast);
  const orm = texture(maps.orm, uvT);

  // Grime toward the base, wet streaks from the top (suppressed on clean white biomes).
  const grimeAmt = tileset?.whiteMode ? 0.12 : WALLS.grime;
  const grime = mix(float(1 - grimeAmt), float(1), smoothstep(0.0, 1.3, y));
  const streakNoise = mx_noise_float(vec2(wuv.x.mul(5.5), y.mul(0.35)))
    .mul(0.5)
    .add(0.5);
  const streak = smoothstep(0.55, 0.85, streakNoise)
    .mul(smoothstep(0.2, 2.2, y))
    .mul(tileset?.whiteMode ? 0.1 : WALLS.streaks);

  let relief: FloatNode = float(0);
  if (detail) {
    const pu = fract(wuv.x.div(2.4));
    const pv = fract(y.div(1.2));
    const seam = max(
      smoothstep(0.012, 0.0, pu.min(pu.oneMinus())),
      smoothstep(0.02, 0.0, pv.min(pv.oneMinus())),
    );
    relief = seam.mul(tileset?.whiteMode ? 0.35 : 0.65);
  }
  const sideColor = base
    .mul(grime)
    .mul(float(1).sub(streak.mul(0.55)))
    .mul(float(1).sub(relief.mul(0.55)));

  // Top: sculpted hex rim along playable floor dropping seamlessly into pure matte void (ref-77.jpg).
  const e = attribute('aExpose', 'vec4');
  const rimMask = smoothstep(0.52, 0.96, e.x);
  const edge = smoothstep(0.88, 0.99, e.x).mul(
    tileset?.wallMode === 'cad_wireframe' || tileset?.wallMode === 'vellum_ink' ? 0.92 : 0.55,
  );
  const topNoise = mx_noise_float(positionWorld.xz.mul(0.85)).mul(0.22).add(0.86);
  const voidBg = new THREE.Color(tileset?.whiteMode ? tileset.bgColor : 0x020305);
  const top = new THREE.Color(tileset?.wallTopTint ?? WALLS.topColor);
  const edgeCol = new THREE.Color(tileset?.wallEdgeTint ?? WALLS.edgeColor);
  const rimCol = mix(
    vec3(top.r, top.g, top.b).mul(topNoise),
    vec3(edgeCol.r, edgeCol.g, edgeCol.b).mul(topNoise),
    edge,
  );
  const topColor = mix(vec3(voidBg.r, voidBg.g, voidBg.b), rimCol, rimMask);

  // Per-tileset signature architectural wall shader emission (disabled on minimal/low tiers for max FPS).
  const mode = tileset?.wallMode ?? 'corroded_conduit';
  let emissive: Vec3Node = vec3(0, 0, 0);
  const wp = positionWorld.xz;

  if (!detail) {
    // Subtle bare architectural edge only when shaders are dialed down in Options.
    emissive = primV.mul(smoothstep(0.92, 0.99, e.x).mul(isTop)).mul(0.25);
  } else if (mode === 'waterfall_projection') {
    // ref-16.jpg: cascading vertical cyan light waterfalls + blooming magenta/gold clusters
    // gated onto curated architectural focal panels framed by pitch-black negative space.
    const panelMask = step(
      0.48,
      mx_noise_float(vec2(wp.x.mul(0.24).floor(), wp.y.mul(0.24).floor()))
        .mul(0.5)
        .add(0.5),
    );
    const fallUv = vec2(wuv.x.mul(3.4), y.mul(0.55).add(u.time.mul(0.65)));
    const threads = smoothstep(0.45, 0.85, mx_noise_float(fallUv).mul(0.5).add(0.5));
    const cluster = smoothstep(
      0.56,
      0.86,
      mx_noise_float(vec2(wuv.x.mul(1.8), y.mul(1.8).sub(u.time.mul(0.12))))
        .mul(0.5)
        .add(0.5),
    );
    const goldMask = smoothstep(
      0.64,
      0.88,
      mx_noise_float(vec2(wuv.x.mul(3.1).add(9.2), y.mul(2.4)))
        .mul(0.5)
        .add(0.5),
    );
    const bloomCol = mix(secV, vec3(1.0, 0.84, 0.25), goldMask);
    const wallProj = primV.mul(threads.mul(0.65)).add(bloomCol.mul(cluster.mul(1.05)));
    emissive = wallProj
      .mul(panelMask)
      .mul(side)
      .mul(smoothstep(0.15, 0.7, y))
      .mul(detail ? 1.05 : 0.65);
  } else if (mode === 'scanline_monolith') {
    // ref-09.jpg: monumental stark white/silver vertical-scanline / moire backlit panels.
    const panelCell = fract(wuv.x.div(3.2));
    const mullion = smoothstep(0.04, 0.08, panelCell).mul(smoothstep(0.04, 0.08, panelCell.oneMinus()));
    const vBand = smoothstep(0.35, 0.65, y).mul(smoothstep(2.9, 2.5, y));
    const scan = sin(wuv.x.mul(48)).mul(0.28).add(0.72);
    const moire = sin(y.mul(5.5).add(u.time.mul(0.4)))
      .mul(0.22)
      .add(0.78);
    const segOn = step(
      0.45,
      mx_noise_float(vec2(wuv.x.div(3.2).floor(), wp.y.mul(0.2)))
        .mul(0.5)
        .add(0.5),
    );
    emissive = primV.mul(mullion).mul(vBand).mul(scan).mul(moire).mul(segOn).mul(side).mul(1.35);
  } else if (mode === 'cellular_media') {
    // ref-31.jpg: raw concrete pillars + glowing floor-to-ceiling blue-white cellular LED media panels.
    const cellN = mx_noise_float(vec2(wuv.x.mul(1.9), y.mul(1.9).add(u.time.mul(0.14)))).abs();
    const membrane = smoothstep(0.16, 0.03, cellN);
    const panelOn = step(
      0.38,
      mx_noise_float(vec2(wp.x.mul(0.22).floor(), wp.y.mul(0.22).floor()))
        .mul(0.5)
        .add(0.5),
    );
    const mediaGlow = mix(vec3(0.14, 0.42, 0.75), primV, membrane)
      .mul(panelOn)
      .mul(smoothstep(0.15, 0.5, y));
    // Yellow industrial band on non-media concrete columns (ref-31 pillar "5").
    const yellowBand = smoothstep(0.08, 0.02, y.sub(1.35).abs()).mul(float(1).sub(panelOn));
    emissive = mediaGlow
      .mul(0.95)
      .add(secV.mul(yellowBand.mul(0.35)))
      .mul(side);
  } else if (mode === 'lilac_bloom') {
    // ref-17.jpg: curated multi-panel backlit lilac/periwinkle/ice-white bloom walls framed by dark walls.
    const panelOn = step(
      0.5,
      mx_noise_float(vec2(wp.x.mul(0.22).floor(), wp.y.mul(0.22).floor()))
        .mul(0.5)
        .add(0.5),
    );
    const panel = fract(wuv.x.div(2.2));
    const mullion = smoothstep(0.03, 0.06, panel).mul(smoothstep(0.03, 0.06, panel.oneMinus()));
    const n1 = mx_noise_float(vec2(wuv.x.mul(4.8), y.mul(4.8).add(u.time.mul(0.08))))
      .mul(0.5)
      .add(0.5);
    const n2 = mx_noise_float(vec2(wuv.x.mul(9.2).add(5.3), y.mul(9.2)))
      .mul(0.5)
      .add(0.5);
    const petals = smoothstep(0.44, 0.8, n1.mul(0.6).add(n2.mul(0.4)));
    const col = mix(secV, primV, smoothstep(0.4, 0.8, n2));
    emissive = mix(col, vec3(1, 1, 1), smoothstep(0.78, 0.94, n1))
      .mul(petals)
      .mul(mullion)
      .mul(panelOn)
      .mul(side)
      .mul(1.25);
  } else if (mode === 'triptych_white') {
    // ref-19.jpg: blinding pure ice-white triptych screens divided by pitch-black mullions + faint violet rim.
    const panel = fract(wuv.x.div(2.6));
    const mullion = smoothstep(0.06, 0.09, panel).mul(smoothstep(0.06, 0.09, panel.oneMinus()));
    const flock = smoothstep(
      0.72,
      0.86,
      mx_noise_float(vec2(wuv.x.mul(3.5), y.mul(3.5).sub(u.time.mul(0.28))))
        .mul(0.5)
        .add(0.5),
    );
    const screen = primV
      .mul(float(1).sub(flock.mul(0.85)))
      .mul(mullion)
      .mul(smoothstep(0.2, 0.45, y));
    const violetTop = secV.mul(smoothstep(2.3, 2.9, y)).mul(0.55);
    emissive = screen.mul(1.35).add(violetTop).mul(side);
  } else if (mode === 'cad_wireframe') {
    // ref-14.jpg + ref-23.jpg: matte #111 stepped vaults with crisp hairline white CAD wireframe edges.
    const gx = fract(wuv.x.mul(1.613));
    const gy = fract(y.mul(1.1));
    const wire = max(
      smoothstep(0.032, 0.008, gx.min(gx.oneMinus())),
      smoothstep(0.032, 0.008, gy.min(gy.oneMinus())),
    );
    const topWire = smoothstep(0.92, 0.99, e.x).mul(isTop);
    emissive = primV.mul(max(wire.mul(side), topWire)).mul(0.9);
  } else if (mode === 'white_stipple' || mode === 'vellum_ink') {
    // ref-20.jpg / ref-28.jpg: high-key alabaster/vellum walls — subtle tinted drafting accent, no dark glow.
    const line = smoothstep(0.025, 0.005, fract(y.mul(1.4)).min(fract(y.mul(1.4)).oneMinus()));
    emissive = primV.mul(line).mul(side).mul(0.18);
  } else if (mode === 'cyanotype_wall') {
    // ref-33.jpg: Prussian-blue walls with chalk-white exposed polygonal rim & photogram grain.
    const rim = smoothstep(0.84, 0.98, e.x).mul(isTop);
    const seam = smoothstep(0.04, 0.01, fract(wuv.x.mul(1.613)).min(fract(wuv.x.mul(1.613)).oneMinus())).mul(
      side,
    );
    emissive = primV.mul(max(rim.mul(0.55), seam.mul(0.42)));
  } else if (mode === 'synaptic_web' || mode === 'astrolabe_dark') {
    // ref-27.jpg / ref-25.jpg: dark glossy walls laced with glowing white geometric/synaptic filaments.
    const diag = fract(wuv.x.mul(0.85).add(y.mul(0.65)));
    const filament = smoothstep(0.022, 0.004, diag.min(diag.oneMinus()));
    const node = smoothstep(
      0.84,
      0.92,
      mx_noise_float(vec2(wuv.x.mul(3.5), y.mul(3.5)))
        .mul(0.5)
        .add(0.5),
    );
    emissive = primV
      .mul(filament.mul(0.75))
      .add(secV.mul(node.mul(0.85)))
      .mul(side);
  } else if (mode === 'amber_spore' || mode === 'ferrofluid_iron') {
    // ref-29.jpg / ref-36.jpg: dark espresso/iron walls with molten amber/copper glow veins.
    const vein = smoothstep(
      0.12,
      0.02,
      mx_noise_float(vec2(wuv.x.mul(1.6), y.mul(1.1).sub(u.time.mul(0.08)))).abs(),
    );
    emissive = mix(primV, secV, smoothstep(1.2, 2.4, y))
      .mul(vein)
      .mul(side)
      .mul(0.95);
  } else {
    // corroded_conduit (ref-05 + ref-12): stark white & arterial crimson vertical light streaks + flickering conduit.
    const stripBand = smoothstep(0.055, 0.012, y.sub(1.45).abs()).mul(side);
    const segNoise = mx_noise_float(vec2(wuv.x.mul(0.55).floor(), wp.y.mul(0.35)))
      .mul(0.5)
      .add(0.5);
    const segOn = smoothstep(0.54, 0.62, segNoise);
    const flick = smoothstep(
      0.15,
      0.85,
      mx_noise_float(vec2(u.time.mul(6.5), segNoise.mul(31.7)))
        .mul(0.5)
        .add(0.5),
    );
    const stripCol = mix(primV, secV, smoothstep(0.68, 0.78, segNoise));
    emissive = stripCol
      .mul(stripBand)
      .mul(segOn)
      .mul(flick.mul(0.6).add(0.4))
      .mul(detail ? 1.4 : 0.8);
  }

  mat.colorNode = vec4(mix(sideColor, topColor, isTop), 1);
  mat.emissiveNode = emissive;
  mat.roughnessNode = mix(
    orm.g
      .mul(0.88)
      .mul(float(1).sub(streak.mul(0.35)))
      .clamp(0.18, 1),
    float(tileset?.whiteMode ? 0.72 : 0.92),
    isTop,
  );
  mat.metalnessNode = orm.b.mul(0.25).mul(side);
  mat.aoNode = mix(orm.r, float(1), isTop);

  const fade = occluding(positionWorld, u);
  mat.maskNode = bool(fade.lessThan(0.02)).or(ditherKeep(fade.mul(0.75)));
  mat.maskShadowNode = bool(true);
  return mat;
}

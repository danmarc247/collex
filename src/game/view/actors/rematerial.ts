/**
 * Re-material: one shared TSL material per costume role (roles.ts), built over the source palette
 * texture without editing any file. The texture's luminance survives as detail and is remapped to
 * a dark palette; procedural layers in bind-pose body coordinates (stable under skinning) add the
 * surface a top-down camera can read:
 *
 * - fabric weave or armour panels as a procedural bump (screen-space derivatives of a height
 *   field projected triplanar from the bind pose), with panel seams and worn edges
 * - grime rising from the feet, rain streaks, and wetness on upward-facing surfaces: darker,
 *   glossy, so the scene's lights leave sharp highlights on shoulders and heads
 * - emissive seams, visors and status lights that flicker subtly, per figure
 * - a fresnel rim in the role's neon
 * - gear baked into the mesh (gear.ts, weapons) shaded by its own surface flags; crash-test bibs
 *   light their seven-segment digits from the figure's seed, so every extra wears a number
 *
 * Per-object values come from `object.userData` through `userData()` nodes, so all instances of a
 * role share one material and one program:
 * - `flash`    0..1 hit flash (hot rim and a short light-up)
 * - `dissolve` 0..1 corpse dissolve into grey foam (noise threshold with a bright edge)
 * - `elite`    0..1 coloured elite rim
 * - `seed`     0..1 per-figure variation (flicker phase, bib number)
 * Call `initActorUserData(obj)` on every mesh before its first render.
 */
import {
  abs,
  attribute,
  cameraViewMatrix,
  clamp,
  color,
  cross,
  dFdx,
  dFdy,
  dot,
  exp2,
  faceDirection,
  float,
  floor,
  fract,
  length,
  max,
  min,
  mix,
  mod,
  mx_noise_float,
  normalGeometry,
  normalView,
  positionView,
  positionViewDirection,
  pow,
  sin,
  smoothstep,
  step,
  texture,
  userData,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { viewTime } from '../fx/shared';
import { BIB_SEG } from './gear';
import { propSurface } from './prop-geo';
import { PART } from './rig';
import { COSTUMES, type Costume, DISSOLVE, ELITE_RIM, type Role } from './roles';
import { ALBEDO } from './tuning';

type N = Node<'float'>;
type V3 = Node<'vec3'>;

export function initActorUserData(o: THREE.Object3D, seed = 0): void {
  o.userData.flash = 0;
  o.userData.dissolve = 0;
  o.userData.elite = 0;
  o.userData.seed = seed;
}

/** 1 where `part` equals id (attribute is a float with exact integer values). */
function isPart(part: N, id: number): N {
  return step(id - 0.5, part).mul(step(part, id + 0.5)) as N;
}

/** 1 inside [a, b] with soft edges of width w. */
function band(x: N, a: number, b: number, w = 0.004): N {
  return smoothstep(a - w, a, x).mul(float(1).sub(smoothstep(b, b + w, x))) as N;
}

interface Masks {
  base: V3;
  accent: N;
  eyes: N;
}

function patternMasks(c: Costume, base: V3, lum: N, sat: N, rig: V3, part: N): Masks {
  const h = rig.y as unknown as N;
  const x = rig.x as unknown as N;
  const z = rig.z as unknown as N;
  const body = isPart(part, PART.body);
  const limbs = max(isPart(part, PART.arm), isPart(part, PART.leg)) as N;
  const headish = max(isPart(part, PART.head), isPart(part, PART.hat)) as N;
  const eyesPart = isPart(part, PART.eyes);
  const zero = float(0) as unknown as N;
  switch (c.pattern) {
    case 'seam': {
      // Cyan seam down the front of the coat, a belt line, piping down the back panel.
      const seam = float(1)
        .sub(smoothstep(0.004, 0.011, abs(x.sub(0.02))))
        .mul(step(0.02, z))
        .mul(band(h, 0.2, 0.54))
        .mul(body) as N;
      const back = float(1)
        .sub(smoothstep(0.003, 0.008, abs(abs(x).sub(0.06))))
        .mul(step(z, -0.05))
        .mul(band(h, 0.2, 0.5))
        .mul(max(body, isPart(part, PART.cape))) as N;
      const cuff = limbs.mul(band(abs(x) as N, 0.3, 0.315, 0.003)) as N;
      return { base, accent: max(max(seam, back), cuff) as N, eyes: eyesPart };
    }
    case 'chevron': {
      // Crash-test dummy: yellow limbs, grey torso, black chevrons across the hips.
      const yellow = color(c.second).mul(lum.mul(0.8).add(0.35)) as unknown as V3;
      let b = mix(base, yellow, limbs) as unknown as V3;
      const chev = step(0.5, fract(h.add(abs(x).mul(1.1)).mul(16)))
        .mul(band(h, 0.18, 0.3))
        .mul(body) as N;
      b = mix(b, vec3(0.012, 0.012, 0.012), chev) as unknown as V3;
      // Crash-test target marks on the sides of the head.
      const tgt = (d: N) => band(d, 0.0, 0.05).mul(step(0.5, fract(h.mul(40).add(x.mul(40))))) as N;
      const target = headish.mul(max(tgt(length(vec3(abs(x).sub(0.2), h.sub(0.78), z)) as N), float(0))) as N;
      b = mix(b, vec3(0.75, 0.6, 0.06), target) as unknown as V3;
      return { base: b, accent: zero, eyes: eyesPart };
    }
    case 'strips': {
      const strips = float(1)
        .sub(step(0.14, fract(h.mul(9))))
        .mul(limbs) as N;
      const spine = float(1)
        .sub(smoothstep(0.006, 0.014, abs(x)))
        .mul(step(z, -0.02))
        .mul(body) as N;
      return { base, accent: max(strips, spine) as N, eyes: eyesPart };
    }
    case 'plates': {
      const helmet = isPart(part, PART.hat).mul(band(h, 0.9, 0.91, 0.003)) as N;
      const chest = body
        .mul(step(0.08, z))
        .mul(band(h, 0.33, 0.345, 0.003))
        .mul(step(abs(x), 0.08)) as N;
      return { base, accent: max(helmet, chest) as N, eyes: eyesPart };
    }
    case 'hazmat': {
      const stain = mx_noise_float(rig.mul(7)).mul(0.5).add(0.5) as N;
      const b = mix(base, base.mul(0.35), smoothstep(0.55, 0.8, stain)) as unknown as V3;
      const bandChest = body.mul(band(h, 0.36, 0.38, 0.004)) as N;
      const hatTrim = isPart(part, PART.hat).mul(band(h, 0.6, 0.615, 0.004)) as N;
      return { base: b, accent: max(bandChest, hatTrim) as N, eyes: eyesPart };
    }
    case 'civilian': {
      const accent = smoothstep(0.38, 0.62, sat).mul(0.55) as N;
      return { base, accent, eyes: eyesPart };
    }
    default:
      return { base, accent: zero, eyes: eyesPart };
  }
}

/** Seven-segment masks for digits 0..9 (bit k = segment a..g). */
const SEVEN = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f] as const;

/** 1 when segment `k` of digit `d` is lit. */
function segmentOn(d: N, k: N): N {
  let mask = float(0) as unknown as N;
  SEVEN.forEach((m, i) => {
    mask = mask.add(float(m).mul(float(1).sub(step(0.5, abs(d.sub(i)))))) as N;
  });
  return mod(floor(mask.div(exp2(k))), 2) as N;
}

/**
 * Procedural surface height (0..1) in bind-pose figure units, triplanar by the bind normal:
 * a fine twill weave for fabric and a panel grid with grooves for armour.
 */
function surfaceHeight(c: Costume, rig: V3): { h: N; groove: N } {
  const n = normalGeometry as unknown as V3;
  const w = pow(abs(n), vec3(4, 4, 4)) as unknown as V3;
  const ws = w.x.add(w.y).add(w.z).max(1e-4) as N;
  const proj = (fn: (u: N, v: N) => N): N =>
    fn(rig.z as unknown as N, rig.y as unknown as N)
      .mul(w.x)
      .add(fn(rig.x as unknown as N, rig.z as unknown as N).mul(w.y))
      .add(fn(rig.x as unknown as N, rig.y as unknown as N).mul(w.z))
      .div(ws) as N;
  const k = c.weaveScale;
  const weave = proj((u, v) =>
    sin(u.add(v).mul(k))
      .mul(0.5)
      .add(0.5)
      .mul(
        sin(v.mul(k * 0.5).sub(u.mul(k * 0.5)))
          .mul(0.3)
          .add(0.7),
      ),
  );
  const ps = c.panelScale;
  const panel = proj((u, v) => {
    const fu = fract(u.mul(ps));
    const fv = fract(v.mul(ps * 1.6));
    const d = min(min(fu, float(1).sub(fu)), min(fv, float(1).sub(fv))) as N;
    return smoothstep(0.0, 0.06, d) as N;
  });
  // Fade each layer out where one period gets smaller than about two pixels (no shimmer).
  const fw = abs(dFdx(rig.y))
    .add(abs(dFdy(rig.y)))
    .add(abs(dFdx(rig.x)))
    .add(abs(dFdy(rig.x))) as N;
  const weaveAA = clamp(float(1).sub(fw.mul(k * 0.35)), 0, 1) as N;
  const panelAA = clamp(float(1).sub(fw.mul(ps * 1.6 * 0.12)), 0, 1) as N;
  const groove = float(1).sub(panel).mul(c.panel).mul(panelAA) as N;
  return { h: weave.mul(c.weave).mul(weaveAA).add(panel.mul(c.panel).mul(panelAA)) as N, groove };
}

/** Perturbs the view normal by the screen-space gradient of a height (Mikkelsen 2010). */
function bumpNormal(h: N, scale: number): V3 {
  const dhx = dFdx(h).mul(scale) as N;
  const dhy = dFdy(h).mul(scale) as N;
  const sx = dFdx(positionView).normalize() as unknown as V3;
  const sy = dFdy(positionView).normalize() as unknown as V3;
  const nv = normalView as unknown as V3;
  const r1 = cross(sy, nv) as unknown as V3;
  const r2 = cross(nv, sx) as unknown as V3;
  const det = dot(sx, r1).mul(faceDirection) as N;
  const g = r1.mul(dhx).add(r2.mul(dhy)).mul(det.sign()) as unknown as V3;
  return abs(det).mul(nv).sub(g).normalize() as unknown as V3;
}

/** Builds the shared material for one role. `map` is the source palette texture or null. */
export function createActorMaterial(role: Role, map: THREE.Texture | null): THREE.MeshPhysicalNodeMaterial {
  const c = COSTUMES[role];
  const m = new THREE.MeshPhysicalNodeMaterial();
  m.name = `actor_${role}`;
  const rig = attribute('rig', 'vec3') as unknown as V3;
  const part = attribute('part', 'float') as unknown as N;
  const gcol = attribute('gcol', 'vec3') as unknown as V3;
  const glow = attribute('glow', 'float') as unknown as N;
  const flag = attribute('flag', 'float') as unknown as N;
  const src = map ? (texture(map, uv()).rgb as unknown as V3) : (vec3(0.5, 0.5, 0.5) as unknown as V3);
  const lum = clamp(dot(src, vec3(0.2126, 0.7152, 0.0722)), 0, 1) as N;
  const mx = max(max(src.x, src.y), src.z) as N;
  const mn = min(min(src.x, src.y), src.z) as N;
  const sat = mx.sub(mn).div(max(mx, 0.001)) as N;
  const base0 = mix(color(c.dark), color(c.light), pow(lum, 0.85)) as unknown as V3;
  const { base, accent, eyes } = patternMasks(c, base0, lum, sat, rig, part);

  const flash = userData('flash', 'float') as unknown as N;
  const dissolve = userData('dissolve', 'float') as unknown as N;
  const elite = userData('elite', 'float') as unknown as N;
  const seed = userData('seed', 'float') as unknown as N;
  const isGear = isPart(part, PART.gear);
  const isBody = float(1).sub(isGear) as N;
  const t = viewTime.add(seed.mul(13.7)) as N;

  // Surface relief, grime, rain and wetness (body only; gear has its own surface).
  const { h: height, groove } = surfaceHeight(c, rig);
  const noise = mx_noise_float(rig.mul(DISSOLVE.scale)).mul(0.5).add(0.5) as N;
  const macro = mx_noise_float(rig.mul(3.1).add(vec3(seed.mul(5), 0, 0)))
    .mul(0.5)
    .add(0.5) as N;
  const upView = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz as unknown as V3;
  const up = dot(normalView, upView) as N;
  const wet = smoothstep(0.25, 0.85, up).mul(c.wet) as N;
  const streak = smoothstep(
    0.62,
    0.9,
    mx_noise_float(vec3(rig.x.mul(40), rig.y.mul(3).add(t.mul(0.4)), rig.z.mul(40))),
  )
    .mul(0.6)
    .mul(c.wet) as N;
  const grime = smoothstep(0.32, 0.0, rig.y).mul(macro.mul(0.6).add(0.4)) as N;
  const wear = groove.mul(smoothstep(0.4, 0.7, macro)) as N;
  let bodyCol = base.mul(float(1).sub(grime.mul(0.55))) as unknown as V3;
  bodyCol = bodyCol
    .mul(float(1).sub(groove.mul(0.55)))
    .add(vec3(wear, wear, wear).mul(0.06)) as unknown as V3;
  bodyCol = bodyCol.mul(float(1).sub(max(wet, streak).mul(0.5))).mul(c.dim ?? 0.8) as unknown as V3;
  // Cap the body albedo: a strong neon sign must lift a figure's highlights, not its whole body.
  bodyCol = min(bodyCol.mul(ALBEDO.dim), vec3(ALBEDO.cap, ALBEDO.cap, ALBEDO.cap)) as unknown as V3;
  const bodyRough = clamp(
    float(c.roughness)
      .add(lum.mul(0.12))
      .add(grime.mul(0.2))
      .add(groove.mul(0.15))
      .sub(max(wet, streak).mul(0.3)),
    0.14,
    1,
  ) as N;

  // Gear: per-vertex surfaces; crash-test bibs draw their number from the seed.
  const g = propSurface(gcol, glow, flag, seed);
  const segId = flag.sub(BIB_SEG) as N;
  const isSeg = step(BIB_SEG - 0.5, flag) as N;
  const dIdx = floor(segId.div(10)) as N;
  const kIdx = segId.sub(dIdx.mul(10)) as N;
  const bibNo = floor(seed.mul(97)).add(2) as N;
  const digitVal = mix(floor(bibNo.div(10)), mod(bibNo, 10), dIdx) as N;
  const lit = segmentOn(digitVal, kIdx).mul(isSeg) as N;
  const gearCol = mix(g.color, color(0xd4cfc2).mul(0.85), isSeg.mul(float(1).sub(lit))) as unknown as V3;

  // Dissolve: a noise field over the body; fragments below the threshold are gone.
  const edge = float(1)
    .sub(smoothstep(dissolve, dissolve.add(0.07), noise))
    .mul(step(0.001, dissolve)) as N;
  m.maskNode = noise.greaterThan(dissolve.mul(1.08));

  const fres = pow(float(1).sub(clamp(dot(normalView, positionViewDirection), 0, 1)), ALBEDO.rimPower) as N;
  const flick = sin(t.mul(17))
    .mul(sin(t.mul(5.3)))
    .mul(0.12)
    .add(0.92) as N;

  const toFoam = smoothstep(0.0, 0.5, dissolve) as N;
  const surf = mix(bodyCol, gearCol, isGear) as unknown as V3;
  m.colorNode = mix(mix(surf, color(DISSOLVE.foam), toFoam), vec3(1, 0.92, 0.86), flash.mul(0.06));
  m.normalNode = bumpNormal(height.mul(isBody), c.bump);
  m.emissiveNode = color(c.accent)
    .mul(accent.mul(c.accentGain).mul(flick).mul(isBody))
    .add(color(c.eyes).mul(eyes.mul(c.eyeGain).mul(flick)))
    .add(g.emissive.mul(isGear).mul(float(1).sub(isSeg)))
    .add(color(c.rim).mul(fres.mul(c.rimGain * ALBEDO.rimScale)))
    .add(color(ELITE_RIM.color).mul(fres.mul(elite).mul(ELITE_RIM.gain)))
    .add(vec3(1, 0.8, 0.62).mul(flash.mul(fres.mul(2.4).add(0.04))))
    .add(color(DISSOLVE.edge).mul(edge.mul(DISSOLVE.edgeGain)));
  m.roughnessNode = mix(bodyRough, g.roughness, isGear);
  // Wet clear coat: a thin, sharp highlight layer so lamps and neon leave crisp glints on shoulders and helmets.
  m.clearcoatNode = max(wet, streak).mul(0.65).mul(isBody).add(isGear.mul(0.25)) as N;
  m.clearcoatRoughnessNode = float(0.07);
  m.metalnessNode = mix(
    float(c.metalness * ALBEDO.metalScale).mul(float(1).sub(wet.mul(0.5))),
    g.metalness,
    isGear,
  );
  return m;
}

/** Additive ghost for dodge afterimages: fresnel-weighted colour, faded by userData.ghost. */
export function createGhostMaterial(tint: number): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial();
  m.name = 'actor_ghost';
  m.transparent = true;
  m.depthWrite = false;
  m.blending = THREE.AdditiveBlending;
  const ghost = userData('ghost', 'float') as unknown as N;
  const fres = pow(float(1).sub(clamp(dot(normalView, positionViewDirection), 0, 1)), 1.6) as N;
  m.colorNode = color(tint).mul(fres.mul(1.8).add(0.02)).mul(ghost);
  return m;
}

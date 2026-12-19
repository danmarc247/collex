/**
 * Re-material: one shared TSL material per costume role (roles.ts), built over the source palette
 * texture without editing any file. The texture's luminance survives as detail and is remapped to
 * a dark palette; procedural masks in bind-pose body coordinates add seams, chevrons, strips and
 * marker lights; a fresnel rim lets wet fabric pick up neon.
 *
 * Per-object values come from `object.userData` through `userData()` nodes, so all instances of a
 * role share one material and one program:
 * - `flash`    0..1 white-hot hit flash
 * - `dissolve` 0..1 corpse dissolve into grey foam (noise threshold with a bright edge)
 * - `elite`    0..1 coloured elite rim
 * Call `initActorUserData(obj)` on every mesh before its first render.
 */
import {
  abs,
  attribute,
  clamp,
  color,
  dot,
  float,
  fract,
  length,
  max,
  min,
  mix,
  mx_noise_float,
  normalView,
  positionLocal,
  positionViewDirection,
  pow,
  sin,
  smoothstep,
  step,
  texture,
  time,
  userData,
  uv,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { PART } from './rig';
import { COSTUMES, type Costume, DISSOLVE, ELITE_RIM, type Role } from './roles';

type N = Node<'float'>;
type V3 = Node<'vec3'>;

export function initActorUserData(o: THREE.Object3D): void {
  o.userData.flash = 0;
  o.userData.dissolve = 0;
  o.userData.elite = 0;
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
      // Glowing cyan tactical coat seams (front + spine + collar trim) and hood visor readable from 360 deg.
      const frontSeam = float(1)
        .sub(smoothstep(0.006, 0.015, abs(x)))
        .mul(band(h, 0.28, 0.76))
        .mul(body) as N;
      const collar = band(h, 0.74, 0.78, 0.008).mul(body) as N;
      const visor = headish.mul(band(h, 0.83, 0.865, 0.007)) as N;
      return { base, accent: max(frontSeam, collar) as N, eyes: max(visor, eyesPart) as N };
    }
    case 'chevron': {
      // Crash-test dummy: yellow limbs, grey torso, black chevrons across the chest.
      const yellow = color(c.second).mul(lum.mul(0.8).add(0.35)) as unknown as V3;
      let b = mix(base, yellow, limbs) as unknown as V3;
      const chev = step(0.5, fract(h.add(abs(x).mul(1.1)).mul(16)))
        .mul(band(h, 0.44, 0.6))
        .mul(body) as N;
      b = mix(b, vec3(0.012, 0.012, 0.012), chev) as unknown as V3;
      // Crash-test target marks on the head.
      const target = headish
        .mul(step(0.05, z))
        .mul(band(length(vec3(x, h.sub(0.86), 0)) as N, 0.0, 0.03)) as N;
      b = mix(b, vec3(0.9, 0.75, 0.1), target) as unknown as V3;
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
      // Riot plating: darker panel seams from the texture's luminance edges, marker lights.
      const shoulderL = float(1).sub(step(0.03, length(vec3(x.sub(0.17), h.sub(0.71), z.sub(0.02)))));
      const shoulderR = float(1).sub(step(0.03, length(vec3(x.add(0.17), h.sub(0.71), z.sub(0.02)))));
      const helmet = isPart(part, PART.hat).mul(band(h, 0.9, 0.91, 0.003)) as N;
      const chest = body
        .mul(step(0.08, z))
        .mul(band(h, 0.6, 0.615, 0.003))
        .mul(step(abs(x), 0.06)) as N;
      const marks = max(max(shoulderL, shoulderR), max(helmet, chest)) as N;
      return { base, accent: marks, eyes: eyesPart };
    }
    case 'hazmat': {
      const stain = mx_noise_float(rig.mul(7)).mul(0.5).add(0.5) as N;
      const b = mix(base, base.mul(0.35), smoothstep(0.55, 0.8, stain)) as unknown as V3;
      const bandChest = body.mul(band(h, 0.6, 0.625, 0.004)) as N;
      const hatTrim = isPart(part, PART.hat).mul(band(h, 0.82, 0.835, 0.004)) as N;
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

/** Builds the shared material for one role. `map` is the source palette texture or null. */
export function createActorMaterial(role: Role, map: THREE.Texture | null): THREE.MeshStandardNodeMaterial {
  const c = COSTUMES[role];
  const m = new THREE.MeshStandardNodeMaterial();
  m.name = `actor_${role}`;
  const rig = attribute('rig', 'vec3') as unknown as V3;
  const part = attribute('part', 'float') as unknown as N;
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

  // Dissolve: a noise field over the body; fragments below the threshold are gone.
  const noise = mx_noise_float(rig.mul(DISSOLVE.scale)).mul(0.5).add(0.5) as N;
  const edge = float(1)
    .sub(smoothstep(dissolve, dissolve.add(0.07), noise))
    .mul(step(0.001, dissolve)) as N;
  m.maskNode = noise.greaterThan(dissolve.mul(1.08));

  const fres = pow(float(1).sub(clamp(dot(normalView, positionViewDirection), 0, 1)), 3) as N;

  // Horizontal scan-band slice-shear glitch on hostile roles (ref-13.jpg): subtle idle drift,
  // spiking violently when taking hits (flash) or for elites/bosses (ref-24.jpg).
  const isHostile =
    role === 'standin' ||
    role === 'runner' ||
    role === 'enforcer' ||
    role === 'heretic' ||
    role === 'understudy';
  if (isHostile) {
    const sliceId = rig.y.mul(8.5).floor();
    const sliceWave = sin(sliceId.mul(17.3).add(time.mul(2.4)));
    const sliceGate = step(0.68, abs(sliceWave));
    const shearAmp = float(0.032).add(flash.mul(0.16)).add(elite.mul(0.045));
    const shearX = sliceWave.mul(sliceGate).mul(shearAmp);
    m.positionNode = positionLocal.add(vec3(shearX, 0, 0));
  }

  const toFoam = smoothstep(0.0, 0.5, dissolve) as N;
  // Elite filigree contour stripes (ref-24.jpg / ref-32.jpg): high-contrast white ink bands.
  const filigree = step(0.84, fract(rig.y.mul(14).add(abs(rig.x).mul(9)))).mul(elite);
  m.colorNode = mix(
    mix(base, color(DISSOLVE.foam), toFoam),
    vec3(1, 1, 1),
    max(flash.mul(0.55), filigree.mul(0.85)),
  );
  m.emissiveNode = color(c.accent)
    .mul(accent.mul(c.accentGain))
    .add(color(c.eyes).mul(eyes.mul(c.eyeGain)))
    .add(color(c.rim).mul(fres.mul(c.rimGain)))
    .add(color(ELITE_RIM.color).mul(fres.mul(elite).mul(ELITE_RIM.gain)))
    .add(vec3(1, 1, 1).mul(filigree.mul(1.35)))
    .add(vec3(1, 0.95, 0.86).mul(flash.mul(2.4)))
    .add(color(DISSOLVE.edge).mul(edge.mul(DISSOLVE.edgeGain)));
  m.roughnessNode = float(c.roughness).add(lum.mul(0.12));
  m.metalnessNode = float(c.metalness);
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
  m.colorNode = color(tint).mul(fres.mul(1.4).add(0.12)).mul(ghost);
  return m;
}

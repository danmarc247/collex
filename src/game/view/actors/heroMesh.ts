/**
 * Unit K-04, the hero (style refs ref-01, ref-48 to ref-54): a lean 7.5-head figure in a gloss-white
 * bubble helmet with a black mirror visor ringed in cyan, a matte-black sculpted suit with charcoal
 * carapace plates and bronze seams, one crimson pauldron on the left shoulder, split charcoal
 * coat-tails lined in crimson, white greaves and dark articulated boots.
 *
 * One skinned mesh, one material, built in code on the hero's own skeleton (hero-rig.ts), which
 * copies the KayKit rig's animation every frame on lean proportions, keeps the feet on the floor,
 * puts the left hand on two-handed grips and swings the coat-tails. The KayKit figure stays
 * loaded and animated underneath but is hidden.
 */
import {
  attribute,
  clamp,
  color,
  dot,
  float,
  max,
  mix,
  normalView,
  positionViewDirection,
  pow,
  uniform,
  userData,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import type { ChassisProfileId } from '../../../sim/systems/chassisProfiles';
import type { CharacterRig } from './character';
import {
  chain,
  loft,
  type Paint,
  type Ring,
  rigid,
  ring,
  roundBox,
  SkinBuilder,
  smooth01,
  sphereCap,
  thickSheet,
  type WeightFn,
  wire,
} from './hero-geo';
import { COAT_SEGS, coatPoint, type HeroBoneName, HeroSkeleton } from './hero-rig';
import { PLAYER_GLOW_COLORS, type PlayerGlowState } from './playerGlow';
import { HERO_BODY, HERO_COAT } from './tuning';
import { WEAPON_GRIP } from './weapons';

/** Hero palette (GAME.md paint colours: cyan accent, crimson as the one warm note). */
const PAINT = {
  shell: { color: 0xf1f2f4, rough: 0.16, metal: 0.04, coat: 1 },
  visor: { color: 0x040507, rough: 0.04, metal: 0.7, coat: 1 },
  suit: { color: 0x121318, rough: 0.62, metal: 0.08 },
  carapace: { color: 0x262931, rough: 0.34, metal: 0.45, coat: 0.3 },
  bronze: { color: 0x9a7a52, rough: 0.3, metal: 0.9 },
  alloy: { color: 0xa3aab4, rough: 0.28, metal: 0.88 },
  crimson: { color: 0xa50f27, rough: 0.2, metal: 0.25, coat: 1, glow: 0.35 },
  lining: { color: 0x7d0c1f, rough: 0.58, metal: 0.05 },
  coat: { color: 0x1b1d23, rough: 0.5, metal: 0.1, coat: 0.15 },
  greave: { color: 0xe4e6ea, rough: 0.22, metal: 0.1, coat: 0.8 },
  boot: { color: 0x0d0e11, rough: 0.4, metal: 0.3 },
  sole: { color: 0x2a2c31, rough: 0.7, metal: 0.2 },
  glove: { color: 0x0b0c0f, rough: 0.48, metal: 0.15 },
  cyan: { color: 0x37e6ff, rough: 0.3, metal: 0, glow: 2.6 },
} as const satisfies Record<string, Paint>;

export interface HeroVisual {
  /** Root of the hero figure (child of the rig's lean group). */
  readonly attachments: THREE.Object3D[];
  readonly mesh: THREE.SkinnedMesh;
  readonly skeleton: HeroSkeleton;
  readonly triangles: number;
  /** Subtle bone-mounted Chassis Profile visual trims (only one active at a time). */
  readonly profileGroups: Readonly<Record<ChassisProfileId, readonly THREE.Group[]>>;
  activeProfile: ChassisProfileId;
  dispose(): void;
}

const FWD = new THREE.Vector3(0, 0, 1);
const UPV = new THREE.Vector3(0, 1, 0);

function buildGeometry(h: HeroSkeleton): THREE.BufferGeometry {
  const b = new SkinBuilder();
  const P = (n: HeroBoneName) => (h.bind[h.i(n)] as THREE.Vector3).clone();
  const I = (n: HeroBoneName) => h.i(n);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  // --- Torso: one sculpted loft, pelvis to neck. Weights follow the spine joints by height.
  const spineW = chain(
    [P('hips'), P('spine'), P('chest'), P('head')],
    [I('hips'), I('spine'), I('chest')],
    0.07,
  );
  const torso: Ring[] = [
    { t: 0.0, a: 0.11, b: 0.085, n: 2.2 },
    { t: 0.08, a: 0.146, b: 0.105, n: 2.4 },
    { t: 0.21, a: 0.163, b: 0.118, n: 2.5 },
    { t: 0.33, a: 0.142, b: 0.104, n: 2.3 },
    { t: 0.46, a: 0.148, b: 0.111, n: 2.4, front: 0.003 },
    { t: 0.6, a: 0.168, b: 0.124, n: 2.6, front: 0.012 },
    { t: 0.73, a: 0.183, b: 0.127, n: 2.8, front: 0.017 },
    { t: 0.83, a: 0.186, b: 0.117, n: 2.9, front: 0.012 },
    { t: 0.9, a: 0.168, b: 0.1, n: 2.6, front: 0.004 },
    { t: 0.96, a: 0.11, b: 0.08, n: 2.2 },
    { t: 1.0, a: 0.07, b: 0.066 },
  ];
  b.add(loft(V(0, 0.8, 0), V(0, 1.49, 0), torso, 32, FWD, { start: 0.035 }), PAINT.suit, spineW);
  // Neck seal: ribbed dark collar up into the helmet.
  const neckW = chain([P('chest'), P('head'), P('head').add(V(0, 0.2, 0))], [I('chest'), I('head')], 0.035);
  b.add(
    loft(
      V(0, 1.43, -0.005),
      V(0, 1.56, 0.0),
      [
        { t: 0, a: 0.085, b: 0.08 },
        { t: 0.3, a: 0.062, b: 0.06 },
        { t: 0.45, a: 0.066, b: 0.064 },
        { t: 0.6, a: 0.06, b: 0.058 },
        { t: 0.75, a: 0.064, b: 0.062 },
        { t: 1, a: 0.058, b: 0.056 },
      ],
      20,
      FWD,
    ),
    PAINT.carapace,
    neckW,
  );
  // Carapace: pectoral plates over a bronze V seam, segmented abdomen, dorsal plate.
  for (const x of [-1, 1]) {
    b.add(
      roundBox(
        V(x * 0.075, 1.322, 0.118),
        V(0.078, 0.066, 0.026),
        0.55,
        10,
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.18, x * 0.3, x * 0.06)),
      ),
      PAINT.carapace,
      spineW,
    );
  }
  b.add(
    wire(
      [
        V(-0.165, 1.3, 0.088),
        V(-0.08, 1.258, 0.138),
        V(0, 1.236, 0.15),
        V(0.08, 1.258, 0.138),
        V(0.165, 1.3, 0.088),
      ],
      0.0055,
      6,
    ),
    PAINT.bronze,
    spineW,
  );
  b.add(wire([V(0, 1.236, 0.15), V(0, 1.36, 0.148), V(0, 1.43, 0.11)], 0.005, 6), PAINT.bronze, spineW);
  [1.175, 1.115, 1.058].forEach((y, k) => {
    b.add(
      roundBox(V(0, y, 0.104 - k * 0.003), V(0.088 - k * 0.006, 0.024, 0.02), 0.5, 8),
      PAINT.carapace,
      spineW,
    );
  });
  b.add(roundBox(V(0, 1.29, -0.118), V(0.095, 0.13, 0.03), 0.55, 10), PAINT.carapace, spineW);
  // Cyan accent: one thin line down the dorsal plate (reads from the top-down camera).
  b.add(wire([V(0, 1.4, -0.142), V(0, 1.29, -0.15), V(0, 1.17, -0.143)], 0.0045, 6), PAINT.cyan, spineW);
  // Belt with a bronze buckle.
  b.add(
    loft(
      V(0, 0.985, 0),
      V(0, 1.025, 0),
      [
        { t: 0, a: 0.16, b: 0.121, n: 2.4 },
        { t: 1, a: 0.155, b: 0.117, n: 2.4 },
      ],
      32,
      FWD,
    ),
    PAINT.carapace,
    spineW,
  );
  b.add(roundBox(V(0, 1.005, 0.122), V(0.03, 0.022, 0.008), 0.5, 6), PAINT.bronze, spineW);

  // --- Helmet: gloss-white bubble, black mirror visor with a cyan rim, ear pods, antennae.
  const head = rigid(I('head'));
  const hc = P('head').add(V(...HERO_BODY.helmet));
  const R = 0.132;
  b.add(roundBox(hc, V(R, R, R), 1, 16), PAINT.shell, head);
  const vDir = V(0, -0.14, 1).normalize();
  const vR = R + 0.004;
  const vA = THREE.MathUtils.degToRad(57);
  b.add(sphereCap(hc, vR, vDir, vA, 40, 10, 0.014), PAINT.visor, head);
  b.add(
    ring(hc.clone().addScaledVector(vDir, vR * Math.cos(vA)), vDir, vR * Math.sin(vA), 0.0035, 48, 6),
    PAINT.cyan,
    head,
  );
  for (const x of [-1, 1]) {
    const pod = hc.clone().add(V(x * (R - 0.006), -0.01, -0.01));
    const podG = new THREE.CylinderGeometry(0.045, 0.045, 0.03, 24, 1);
    podG.rotateZ(Math.PI / 2);
    podG.translate(pod.x, pod.y, pod.z);
    b.add(podG, PAINT.alloy, head);
    const capG = new THREE.CylinderGeometry(0.028, 0.03, 0.012, 20, 1);
    capG.rotateZ(Math.PI / 2);
    capG.translate(pod.x + x * 0.019, pod.y, pod.z);
    b.add(capG, PAINT.carapace, head);
  }
  // Crown ridge over the top, front to back.
  const ridge: THREE.Vector3[] = [];
  for (let k = 0; k <= 8; k++) {
    const a = THREE.MathUtils.degToRad(40 + k * 16);
    ridge.push(hc.clone().add(V(0, Math.sin(a) * (R + 0.003), Math.cos(a) * (R + 0.003))));
  }
  b.add(wire(ridge, 0.007, 8), PAINT.alloy, head);
  // Swept-back wire antennae (ref-54): two long, one short, from the back of the crown.
  const ant = (x: number, len: number, rise: number, r: number) => {
    const base = hc.clone().add(V(x * 0.06, R * 0.62, -R * 0.74));
    const tip = base.clone().add(V(x * 0.12 * len, rise * len, -len));
    b.add(wire([base, base.clone().lerp(tip, 0.5), tip], r, 5), PAINT.alloy, head);
    b.add(roundBox(tip, V(0.007, 0.007, 0.007), 1, 4), PAINT.alloy, head);
  };
  ant(1, 0.42, 0.42, 0.0035);
  ant(-1, 0.36, 0.5, 0.0035);
  ant(0.3, 0.2, 0.7, 0.003);

  // --- Arms.
  for (const s of ['l', 'r'] as const) {
    const A = P(`upperarm${s}`);
    const E = P(`lowerarm${s}`);
    const W = P(`wrist${s}`);
    const H = P(`hand${s}`);
    const ax = E.clone().sub(A).normalize();
    const aIn = A.clone().addScaledVector(ax, -0.05);
    const armW = chain(
      [aIn, A, E, W, H],
      [I('chest'), I(`upperarm${s}`), I(`lowerarm${s}`), I(`wrist${s}`)],
      0.045,
    );
    b.add(
      loft(
        aIn,
        E.clone().addScaledVector(ax, 0.02),
        [
          { t: 0, a: 0.054, b: 0.056 },
          { t: 0.22, a: 0.062, b: 0.06 },
          { t: 0.6, a: 0.05, b: 0.049 },
          { t: 1, a: 0.043, b: 0.043 },
        ],
        20,
        UPV,
        { start: 0.02 },
      ),
      PAINT.suit,
      armW,
    );
    b.add(
      loft(
        E.clone().addScaledVector(ax, -0.01),
        W.clone().addScaledVector(ax, 0.01),
        [
          { t: 0, a: 0.041, b: 0.041 },
          { t: 0.3, a: 0.043, b: 0.04 },
          { t: 1, a: 0.031, b: 0.03 },
        ],
        18,
        UPV,
      ),
      PAINT.suit,
      armW,
    );
    // Alloy bracer over the forearm.
    b.add(
      loft(
        E.clone().addScaledVector(ax, 0.07),
        W.clone().addScaledVector(ax, -0.02),
        [
          { t: 0, a: 0.044, b: 0.043, n: 2.6 },
          { t: 0.5, a: 0.046, b: 0.042, n: 2.6 },
          { t: 1, a: 0.037, b: 0.035, n: 2.6 },
        ],
        18,
        UPV,
      ),
      PAINT.alloy,
      armW,
    );
    if (s === 'l')
      b.add(ring(W.clone().addScaledVector(ax, -0.012), ax, 0.036, 0.006, 24, 6), PAINT.crimson, armW);
    // Gloved hand closed around a grip (the source rig has no fingers), thumb on top.
    const handW = chain([W, H, H.clone().addScaledVector(ax, 0.2)], [I(`wrist${s}`), I(`hand${s}`)], 0.02);
    const q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), ax);
    b.add(
      roundBox(H.clone().addScaledVector(ax, 0.035), V(0.05, 0.026, 0.042), 0.55, 8, q),
      PAINT.glove,
      handW,
    );
    b.add(
      roundBox(
        H.clone()
          .addScaledVector(ax, 0.02)
          .add(V(0, 0.012, 0.035)),
        V(0.032, 0.014, 0.014),
        0.7,
        6,
        q,
      ),
      PAINT.glove,
      handW,
    );
  }

  // --- Crimson pauldron on the left shoulder (two lacquered lames), shared by chest and arm.
  const padW: WeightFn = () => [I('upperarml'), 0.55, I('chest'), 0.45];
  const sh = P('upperarml');
  b.add(
    sphereCap(sh.clone().add(V(0.012, 0.028, 0)), 0.088, V(0.5, 1, 0), 1.15, 32, 9, 0.012, V(1.22, 1, 0.8)),
    PAINT.crimson,
    padW,
  );
  b.add(
    sphereCap(sh.clone().add(V(0.045, -0.006, 0)), 0.078, V(1, 0.45, 0), 0.95, 28, 7, 0.01, V(1.15, 1, 0.8)),
    PAINT.crimson,
    padW,
  );
  b.add(
    ring(
      sh
        .clone()
        .add(V(0.012, 0.028, 0))
        .addScaledVector(V(0.5, 1, 0).normalize(), 0.088 * Math.cos(1.15) * 0.8),
      V(0.5, 1, 0),
      0.088 * Math.sin(1.15) * 1.0,
      0.004,
      32,
      5,
    ),
    PAINT.bronze,
    padW,
  );

  // Right shoulder: a low charcoal deltoid plate (the crimson stays one-sided).
  const shR = P('upperarmr');
  b.add(
    sphereCap(shR.clone().add(V(-0.01, 0.02, 0)), 0.074, V(-0.6, 1, 0), 1.05, 28, 7, 0.01, V(1.15, 1, 0.8)),
    PAINT.carapace,
    () => [I('upperarmr'), 0.55, I('chest'), 0.45],
  );

  // --- Legs: suit thighs, knee caps, white greaves, articulated boots.
  for (const s of ['l', 'r'] as const) {
    const J0 = P(`upperleg${s}`);
    const J1 = P(`lowerleg${s}`);
    const J2 = P(`foot${s}`);
    const J3 = P(`toes${s}`);
    const top = J0.clone().add(V(0, 0.09, 0));
    const legW = chain(
      [top, J0, J1, J2, J3],
      [I('hips'), I(`upperleg${s}`), I(`lowerleg${s}`), I(`foot${s}`)],
      0.055,
    );
    b.add(
      loft(
        top,
        J1.clone().add(V(0, -0.02, 0)),
        [
          { t: 0, a: 0.082, b: 0.085 },
          { t: 0.18, a: 0.088, b: 0.09 },
          { t: 0.55, a: 0.074, b: 0.078 },
          { t: 0.9, a: 0.058, b: 0.06 },
          { t: 1, a: 0.055, b: 0.058 },
        ],
        22,
        FWD,
      ),
      PAINT.suit,
      legW,
    );
    b.add(
      roundBox(J1.clone().add(V(0, 0.005, 0.05)), V(0.042, 0.05, 0.022), 0.6, 8),
      PAINT.carapace,
      rigid(I(`lowerleg${s}`)),
    );
    const shinW = chain([J1, J2, J3], [I(`lowerleg${s}`), I(`foot${s}`)], 0.035);
    b.add(
      loft(
        J1.clone().add(V(0, 0.01, 0)),
        J2.clone().add(V(0, 0.02, 0)),
        [
          { t: 0, a: 0.056, b: 0.058 },
          { t: 0.22, a: 0.062, b: 0.067, front: -0.004 },
          { t: 0.7, a: 0.046, b: 0.049 },
          { t: 1, a: 0.039, b: 0.041 },
        ],
        22,
        FWD,
      ),
      PAINT.greave,
      shinW,
    );
    // Boot: cuff around the ankle, foot shell, toe cap, sole. Weighted foot -> toes across the ball.
    const bootW: WeightFn = (p) => {
      const w = smooth01(J3.z - 0.035, J3.z + 0.035, p.z);
      return w <= 0 ? [I(`foot${s}`), 1, I(`foot${s}`), 0] : [I(`toes${s}`), w, I(`foot${s}`), 1 - w];
    };
    b.add(
      loft(
        V(J2.x, 0.06, J2.z),
        V(J2.x, 0.16, J2.z),
        [
          { t: 0, a: 0.05, b: 0.058, n: 2.6 },
          { t: 1, a: 0.045, b: 0.048, n: 2.4 },
        ],
        20,
        FWD,
        { start: 0 },
      ),
      PAINT.boot,
      shinW,
    );
    b.add(roundBox(V(J2.x, 0.05, J2.z + 0.045), V(0.048, 0.05, 0.115), 0.6, 10), PAINT.boot, bootW);
    b.add(roundBox(V(J2.x, 0.048, J2.z + 0.14), V(0.044, 0.035, 0.045), 0.7, 8), PAINT.carapace, bootW);
    b.add(roundBox(V(J2.x, 0.009, J2.z + 0.05), V(0.05, 0.009, 0.125), 0.4, 8), PAINT.sole, bootW);
  }

  // --- Coat-tails: two thick panels (charcoal outside, crimson lining) on the coat rope bones.
  for (const s of ['l', 'r'] as const) {
    const joints: THREE.Vector3[] = [];
    for (let k = 0; k <= COAT_SEGS; k++) joints.push(coatPoint(s, 0.5, k / COAT_SEGS, new THREE.Vector3()));
    const top = joints[0]?.clone().add(V(0, 0.08, 0)) as THREE.Vector3;
    const bones = [I('hips')];
    for (let k = 0; k < COAT_SEGS; k++) bones.push(I(`coat${s}${k as 0 | 1 | 2}`));
    const along = chain([top, ...joints], bones, 0.05);
    // Every vertex takes the weights of the panel's centre line at its height.
    const coatW: WeightFn = (p) => {
      const v = Math.min(1, Math.max(0, (HERO_COAT.top - p.y) / HERO_COAT.length));
      return along(coatPoint(s, 0.5, v, new THREE.Vector3()));
    };
    const sheet = thickSheet(
      9,
      14,
      (u, v, out) => {
        coatPoint(s, s === 'l' ? u : 1 - u, v, out);
      },
      HERO_COAT.thickness,
    );
    b.add(sheet.outer, PAINT.coat, coatW);
    b.add(sheet.inner, PAINT.lining, coatW);
  }
  return b.build();
}

/** Bloom threshold is 0.94; clamp reactive ailment emissive safely below blowout. */
export const HERO_MAX_AILMENT_EMISSIVE = 0.92;

export interface HeroUniformNode<T> {
  value: T;
  readonly isUniformNode?: boolean;
}

export interface HeroMaterialUserData {
  ailmentColor: HeroUniformNode<THREE.Color>;
  ailmentStrength: HeroUniformNode<number>;
}

export type HeroGlowTarget = THREE.Object3D | null | undefined;
export type HeroGlowStateInput = Pick<PlayerGlowState, 'emissiveHex' | 'emissiveStrength'> | null | undefined;

function clampAilmentEmissive(strength: number): number {
  if (!Number.isFinite(strength)) return 0;
  return strength <= 0 ? 0 : Math.min(strength, HERO_MAX_AILMENT_EMISSIVE);
}

/**
 * Builds K-04's single PBR physical node material preserving the 3-material vertex-attribute split
 * (ceramic shell, matte charcoal suit/carapace, crimson lacquer/lining) plus reactive TSL
 * `ailmentColor` / `ailmentStrength` uniforms stored on `material.userData`.
 */
export function createHeroMaterial(): THREE.MeshPhysicalNodeMaterial {
  const m = new THREE.MeshPhysicalNodeMaterial();
  m.name = 'hero-k04';
  type N = Node<'float'>;
  type V3 = Node<'vec3'>;
  const c = attribute('color', 'vec3') as unknown as V3;
  const pbr = attribute('pbr', 'vec4') as unknown as Node<'vec4'>;
  const glow = pbr.w as unknown as N;
  const flash = userData('flash', 'float') as unknown as N;

  const ailmentColor = uniform(new THREE.Color(PLAYER_GLOW_COLORS.baselineCyan));
  const ailmentStrength = uniform(0);
  m.userData.ailmentColor = ailmentColor;
  m.userData.ailmentStrength = ailmentStrength;

  const fres = pow(float(1).sub(clamp(dot(normalView, positionViewDirection), 0, 1)), 3) as N;
  const clampedStrength = clamp(ailmentStrength, 0, HERO_MAX_AILMENT_EMISSIVE) as N;
  const ailmentBlend = clamp(clampedStrength.div(0.08), 0, 1) as N;
  const accentMask = clamp(glow, 0, 1) as N;
  const glowMask = clamp(max(accentMask, fres), 0, 1) as N;
  const ailmentVec = ailmentColor as unknown as V3;

  m.colorNode = mix(c.mul(float(1).sub(glow.min(1).mul(0.6))), vec3(1, 1, 1), flash.mul(0.5));
  m.roughnessNode = pbr.x;
  m.metalnessNode = pbr.y;
  m.clearcoatNode = pbr.z;
  m.clearcoatRoughnessNode = float(0.06);

  // Cool rim so the dark suit separates from wet dark floors; ailment glow clamped <= 0.92; hit flash on top.
  const baselineEmissive = c.mul(glow).add(color(0x6f8fb0).mul(fres.mul(0.22)));
  const ailmentEmissive = ailmentVec.mul(clampedStrength).mul(glowMask);
  m.emissiveNode = mix(baselineEmissive, ailmentEmissive, ailmentBlend).add(
    vec3(1, 0.95, 0.86).mul(flash.mul(2.4)),
  );
  return m;
}

function syncMaterialAilmentGlow(
  material: THREE.Material | null | undefined,
  emissiveHex: number,
  clampedStrength: number,
): void {
  if (!material?.userData) return;
  const ud = material.userData as Partial<HeroMaterialUserData>;
  const colorUniform = ud.ailmentColor;
  if (colorUniform?.value && typeof colorUniform.value.setHex === 'function') {
    colorUniform.value.setHex(emissiveHex);
  }
  const strengthUniform = ud.ailmentStrength;
  if (strengthUniform && typeof strengthUniform.value === 'number') {
    strengthUniform.value = clampedStrength;
  }
}

function syncObjectAilmentGlow(obj: THREE.Object3D, emissiveHex: number, clampedStrength: number): void {
  const meshLike = obj as THREE.Object3D & {
    material?: THREE.Material | THREE.Material[] | null;
  };
  const mat = meshLike.material;
  if (Array.isArray(mat)) {
    for (let i = 0; i < mat.length; i++) {
      syncMaterialAilmentGlow(mat[i], emissiveHex, clampedStrength);
    }
  } else if (mat) {
    syncMaterialAilmentGlow(mat, emissiveHex, clampedStrength);
  }
  const children = obj.children;
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    if (child) syncObjectAilmentGlow(child, emissiveHex, clampedStrength);
  }
}

/**
 * Updates `material.userData` ailment TSL uniforms in-place with zero per-frame allocations
 * across a hero mesh or hierarchy, clamping emissive strength cleanly to `<= 0.92`.
 */
export function syncHeroAilmentGlow(meshOrGroup: HeroGlowTarget, glowState: HeroGlowStateInput): void {
  if (!meshOrGroup) return;
  const emissiveHex =
    glowState && Number.isFinite(glowState.emissiveHex)
      ? glowState.emissiveHex
      : PLAYER_GLOW_COLORS.baselineCyan;
  const clampedStrength = glowState ? clampAilmentEmissive(glowState.emissiveStrength) : 0;
  syncObjectAilmentGlow(meshOrGroup, emissiveHex, clampedStrength);
}

/** Switches K-04's subtle bone-mounted Chassis Profile silhouette/trim visibility (zero allocations). */
export function syncHeroChassisProfile(
  visual: HeroVisual | null | undefined,
  profileId: ChassisProfileId,
): void {
  if (!visual || visual.activeProfile === profileId) return;
  visual.activeProfile = profileId;
  const profiles: readonly ChassisProfileId[] = ['vanguard_breacher', 'arc_technician', 'optic_marksman'];
  for (let i = 0; i < profiles.length; i++) {
    const id = profiles[i] as ChassisProfileId;
    const visible = id === profileId;
    const groups = visual.profileGroups[id];
    for (let j = 0; j < groups.length; j++) {
      const g = groups[j];
      if (g) g.visible = visible;
    }
  }
}

interface BuiltProfileTrims {
  readonly profileGroups: Readonly<Record<ChassisProfileId, readonly THREE.Group[]>>;
  dispose(): void;
}

/**
 * Builds subtle, hard-sci-fi silhouette & trim attachments for the 3 Chassis Profiles,
 * mounted directly onto K-04's animated `chest` and `head` bones so they move naturally.
 */
function buildChassisProfileTrims(hero: HeroSkeleton): BuiltProfileTrims {
  const chestBone = hero.skeleton.bones[hero.i('chest')] ?? hero.root;
  const headBone = hero.skeleton.bones[hero.i('head')] ?? hero.root;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const gunmetalMat = trackMat(
    new THREE.MeshStandardNodeMaterial({ color: 0x262a30, roughness: 0.42, metalness: 0.72 }),
  );
  const crimsonArmorMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      color: 0xb81a38,
      emissive: 0x3b0712,
      emissiveIntensity: 0.45,
      roughness: 0.36,
      metalness: 0.48,
    }),
  );
  const cyanCoilMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      color: 0x18e0d0,
      emissive: 0x18e0d0,
      emissiveIntensity: 1.35,
      roughness: 0.25,
      metalness: 0.2,
    }),
  );
  const amberOpticMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      color: 0xffb347,
      emissive: 0xffb347,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.15,
    }),
  );

  // 1. Vanguard Breacher: reinforced angular left pauldron shield + sternum bumper plate.
  const vanguardChest = new THREE.Group();
  vanguardChest.name = 'k04_profile_vanguard_chest';
  const pauldronShield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.14, 0.16)), crimsonArmorMat);
  pauldronShield.position.set(0.24, 0.12, 0.01);
  pauldronShield.rotation.set(0.08, 0.12, -0.28);
  pauldronShield.castShadow = true;
  const sternumPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.13, 0.055)), gunmetalMat);
  sternumPlate.position.set(0, 0.06, 0.125);
  sternumPlate.castShadow = true;
  vanguardChest.add(pauldronShield, sternumPlate);
  chestBone.add(vanguardChest);

  // 2. Arc Technician: twin compact dorsal dielectric capacitor coils with cyan emitter rings.
  const arcChest = new THREE.Group();
  arcChest.name = 'k04_profile_arc_chest';
  const coilBodyGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.036, 0.2, 8));
  const coilRingGeo = trackGeo(new THREE.TorusGeometry(0.038, 0.009, 6, 12));
  for (const side of [-1, 1] as const) {
    const coil = new THREE.Mesh(coilBodyGeo, gunmetalMat);
    coil.position.set(side * 0.095, 0.14, -0.145);
    coil.rotation.set(-0.22, 0, side * 0.14);
    coil.castShadow = true;
    const ring = new THREE.Mesh(coilRingGeo, cyanCoilMat);
    ring.position.set(side * 0.098, 0.18, -0.152);
    ring.rotation.set(Math.PI / 2 - 0.22, 0, side * 0.14);
    arcChest.add(coil, ring);
  }
  arcChest.visible = false;
  chestBone.add(arcChest);

  // 3. Optic Marksman: asymmetric left-temple rangefinder monocular + sleek collar telemetry mast.
  const opticHead = new THREE.Group();
  opticHead.name = 'k04_profile_optic_head';
  const scopeHousing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.042, 0.11)), gunmetalMat);
  scopeHousing.position.set(0.115, 0.04, 0.055);
  const scopeLens = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.015, 8)),
    amberOpticMat,
  );
  scopeLens.rotation.x = Math.PI / 2;
  scopeLens.position.set(0.115, 0.04, 0.112);
  opticHead.add(scopeHousing, scopeLens);
  opticHead.visible = false;
  headBone.add(opticHead);

  const opticChest = new THREE.Group();
  opticChest.name = 'k04_profile_optic_chest';
  const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.01, 0.24, 6)), gunmetalMat);
  mast.position.set(-0.14, 0.24, -0.1);
  mast.rotation.z = 0.16;
  const mastTip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.022, 0.022, 0.022)), amberOpticMat);
  mastTip.position.set(-0.16, 0.355, -0.1);
  opticChest.add(mast, mastTip);
  opticChest.visible = false;
  chestBone.add(opticChest);

  const profileGroups: Readonly<Record<ChassisProfileId, readonly THREE.Group[]>> = {
    vanguard_breacher: [vanguardChest],
    arc_technician: [arcChest],
    optic_marksman: [opticHead, opticChest],
  };

  return {
    profileGroups,
    dispose() {
      vanguardChest.removeFromParent();
      arcChest.removeFromParent();
      opticHead.removeFromParent();
      opticChest.removeFromParent();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

/**
 * Builds K-04 on the rig: hides the KayKit figure, adds the hero figure under the rig's lean
 * group, routes the weapon slots to the hero's hands and copies the pose every mixer update.
 */
export function attachHeroMesh(rig: CharacterRig): HeroVisual {
  const hero = new HeroSkeleton(rig.mesh);
  const geometry = buildGeometry(hero);
  const material = createHeroMaterial();
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = 'k04_body';
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.flash = 0;
  hero.root.add(mesh);
  // Positions are in the figure root's bind space; the root is at identity right now.
  hero.root.updateMatrixWorld(true);
  mesh.bind(hero.skeleton, new THREE.Matrix4());

  // The rig's root carries the figure scale for the KayKit model; the hero is built in metres.
  rig.root.updateMatrixWorld(true);
  const s = rig.root.scale.x || 1;
  hero.root.scale.setScalar(1 / s);
  rig.lean.add(hero.root);
  rig.mesh.visible = false;
  const prevR = rig.handR;
  const prevL = rig.handL;
  rig.handR = hero.slotR;
  rig.handL = hero.slotL;
  rig.costume = mesh;
  let weaponName = '';
  rig.afterUpdate = (dt) => {
    // Grip of the weapon in the right hand (two-handed weapons pull the left hand onto it).
    const w = hero.slotR.children[0];
    const name = w?.name ?? '';
    if (name !== weaponName) {
      weaponName = name;
      const g = WEAPON_GRIP[name.replace(/^weapon_/, '')];
      hero.grip = g ? { axis: new THREE.Vector3(...g.axis), dist: g.dist } : null;
    }
    hero.strideTarget = rig.stride;
    hero.update(dt);
    mesh.userData.flash = rig.mesh.userData.flash ?? 0;
    mesh.castShadow = rig.mesh.castShadow;
  };
  hero.update(0);
  const trims = buildChassisProfileTrims(hero);
  const triangles = (geometry.index?.count ?? 0) / 3;

  return {
    attachments: [hero.root],
    mesh,
    skeleton: hero,
    triangles,
    profileGroups: trims.profileGroups,
    activeProfile: 'vanguard_breacher',
    dispose() {
      trims.dispose();
      rig.afterUpdate = null;
      rig.costume = null;
      rig.handR = prevR;
      rig.handL = prevL;
      for (const c of [...hero.slotR.children, ...hero.slotL.children]) c.removeFromParent();
      mesh.removeFromParent();
      hero.dispose();
      geometry.dispose();
      material.dispose();
      rig.mesh.visible = true;
    },
  };
}

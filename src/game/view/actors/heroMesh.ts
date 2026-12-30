/**
 * Unit K-04, the hero (style refs ref-01, ref-48 to ref-54): a lean 7.5-head figure in a gloss-white
 * bubble helmet with a black mirror visor ringed in cyan, a matte-black sculpted suit with charcoal
 * carapace plates and bronze seams, one crimson pauldron on the left shoulder, split charcoal
 * coat-tails lined in crimson, white greaves and dark articulated boots.
 *
 * One skinned mesh, one material, built from Blender assemblies on the hero's own skeleton (hero-rig.ts), which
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
  positionGeometry,
  positionViewDirection,
  pow,
  uniform,
  userData,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { dropDrawn } from '../../../engine/forgetDrawn';
import { addContour } from '../ink/contour';
import { inked } from '../ink/hatch';
import { brushedAlloy, millUV } from './alloy';
import type { CharacterRig } from './character';
import { castModel } from './foundry';
import { chain, rigid, SkinBuilder, type WeightFn } from './hero-geo';
import { type HeroBoneName, HeroSkeleton } from './hero-rig';
import { COAT_SEGS, coatJoints, coatPoint } from './heroCoat';
import { createHeroLoadout } from './heroLoadout';

import { hitLight, hitSurface } from './hitTone';
import { press } from './patina';
import { PLAYER_GLOW_COLORS, type PlayerGlowState } from './playerGlow';
import { HERO_BODY, HERO_COAT } from './tuning';
import { WEAPON_GRIP } from './weapons';

export interface HeroVisual {
  /** Root of the hero figure (child of the rig's lean group). */
  readonly attachments: THREE.Object3D[];
  readonly mesh: THREE.SkinnedMesh;
  readonly skeleton: HeroSkeleton;
  readonly triangles: number;
  readonly loadout: ReturnType<typeof createHeroLoadout>;
  dispose(): void;
}

function buildGeometry(h: HeroSkeleton): THREE.BufferGeometry {
  const b = new SkinBuilder();
  const P = (n: HeroBoneName) => (h.bind[h.i(n)] as THREE.Vector3).clone();
  const I = (n: HeroBoneName) => h.i(n);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  const add = (name: string, at: THREE.Vector3, weight: WeightFn, rotation = 0) => {
    const g = castModel(`suit_${name}`).rotateZ(rotation).translate(at.x, at.y, at.z);
    b.add(g, weight);
  };
  add(
    'body',
    V(0, 0, 0),
    chain([P('hips'), P('spine'), P('chest'), P('head')], [I('hips'), I('spine'), I('chest')], 0.07),
  );
  for (const key of ['helmet', 'visor', 'signal', 'harness'])
    add(key, P('head').add(V(...HERO_BODY.helmet)), rigid(I('head')));
  for (const side of ['l', 'r'] as const) {
    const sign = side === 'l' ? 1 : -1;
    const arm = P(`upperarm${side}`),
      elbow = P(`lowerarm${side}`),
      wrist = P(`wrist${side}`);
    const rotate = sign * Math.PI * 0.5;
    add(
      side === 'r' ? 'pauldron' : 'cap',
      arm.clone().add(V(sign * 0.049, -0.016, 0)),
      rigid(I('chest')),
      -sign * 0.23,
    );
    add('arm', arm.lerp(elbow, 0.5), rigid(I(`upperarm${side}`)), rotate);
    add('bracer', elbow.lerp(wrist, 0.5), rigid(I(`lowerarm${side}`)), rotate);
    add('hand', P(`hand${side}`), rigid(I(`hand${side}`)), rotate);
    const hip = P(`upperleg${side}`),
      knee = P(`lowerleg${side}`),
      ankle = P(`foot${side}`);
    add('thigh', hip.lerp(knee, 0.5), rigid(I(`upperleg${side}`)));
    add('boot', knee.lerp(ankle, 0.5), rigid(I(`lowerleg${side}`)));
    add('foot', V(ankle.x, 0, ankle.z), rigid(I(`foot${side}`)));
  }
  // --- Coat-tails: two thick panels (charcoal outside, crimson lining) on the coat rope bones.
  for (const s of ['l', 'r'] as const) {
    const joints = coatJoints(s);
    const top = joints[0]?.clone().add(V(0, 0.08, 0)) as THREE.Vector3;
    const bones = [I('hips')];
    for (let k = 0; k < COAT_SEGS; k++) bones.push(I(`coat${s}${k}` as HeroBoneName));
    const along = chain([top, ...joints], bones, 0.05);
    // Every vertex takes the weights of the panel's centre line at its height.
    const coatW: WeightFn = (p) => {
      const v = Math.min(1, Math.max(0, (HERO_COAT.top - p.y) / HERO_COAT.length));
      return along(coatPoint(s, 0.5, v, new THREE.Vector3()));
    };
    add(`coat_${s}`, V(0, 0, 0), coatW);
    add(`lining_${s}`, V(0, 0, 0), coatW);
  }
  const geo = b.build();
  millUV(geo);
  return geo;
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
  // A hit burns along the outline, so that folds, helmet and arms stay readable inside it.
  const outline = pow(float(1).sub(clamp(dot(normalView, positionViewDirection), 0, 1)), 2) as N;
  const clampedStrength = clamp(ailmentStrength, 0, HERO_MAX_AILMENT_EMISSIVE) as N;
  const ailmentBlend = clamp(clampedStrength.div(0.08), 0, 1) as N;
  const accentMask = clamp(glow, 0, 1) as N;
  const glowMask = clamp(max(accentMask, fres), 0, 1) as N;
  const ailmentVec = ailmentColor as unknown as V3;

  brushedAlloy(m);
  const surface = press(m, positionGeometry, 2.4);
  const painted = surface ? surface.apply(c, 0.71, true) : c;
  m.colorNode = hitSurface(painted.mul(float(1).sub(glow.min(1).mul(0.6))) as unknown as V3, flash, 0.16);
  m.roughnessNode = surface ? pbr.x.add(surface.rough).clamp(0.065, 0.95) : pbr.x;
  m.metalnessNode = pbr.y;
  m.clearcoatNode = pbr.z;
  m.clearcoatRoughnessNode = float(0.06);

  // Cool rim so the dark suit separates from wet dark floors; ailment glow clamped <= 0.92; hit flash on top.
  const baselineEmissive = c.mul(glow).add(color(0x6f8fb0).mul(fres.mul(0.22)));
  const ailmentEmissive = ailmentVec.mul(clampedStrength).mul(glowMask);
  m.emissiveNode = mix(baselineEmissive, ailmentEmissive, ailmentBlend).add(
    hitLight(vec3(1, 0.86, 0.66).mul(outline.mul(1.9).add(0.05)) as unknown as V3, flash),
  );
  inked(m, 'apart');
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

  // The rig's root carries the figure scale of the shared skeleton; the hero is built in metres.
  rig.root.updateMatrixWorld(true);
  const s = rig.root.scale.x || 1;
  hero.root.scale.setScalar(1 / s);
  rig.lean.add(hero.root);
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
    hero.update(dt, rig.plantFeet);
    mesh.userData.flash = rig.mesh.userData.flash ?? 0;
    gear.castShadow = mesh.castShadow = rig.mesh.castShadow;
  };
  hero.update(0);
  const loadout = createHeroLoadout(hero);
  const gear = new THREE.SkinnedMesh(loadout.geometry, material);
  gear.name = 'k04_loadout';
  gear.frustumCulled = false;
  gear.userData = mesh.userData;
  gear.receiveShadow = true;
  gear.bind(hero.skeleton, new THREE.Matrix4());
  hero.root.add(gear);
  addContour(mesh);
  addContour(gear);
  const triangles = (geometry.index?.count ?? 0) / 3;

  return {
    attachments: [hero.root],
    mesh,
    skeleton: hero,
    triangles,
    loadout,
    dispose() {
      loadout.dispose();
      rig.afterUpdate = null;
      rig.costume = null;
      rig.handR = prevR;
      rig.handL = prevL;
      for (const c of [...hero.slotR.children, ...hero.slotL.children]) c.removeFromParent();
      dropDrawn(hero.root);
      hero.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}

/**
 * Unit K-04, the hero (style refs ref-01, ref-48 to ref-54): a lean 7.5-head figure in a gloss-white
 * bubble helmet with a black mirror visor ringed in cyan, a matte-black pressure suit under a charcoal
 * flight vest with webbing, one crimson shell on the right upper arm, split charcoal coat-tails lined
 * in crimson, white boot shafts and dark boots. Sewn and strapped, never plate armour.
 *
 * One skinned mesh with its own maps (scripts/blender/hero.py), on the hero's own skeleton (hero-rig.ts),
 * which copies the KayKit rig's animation every frame on lean proportions, keeps the feet on the floor,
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
  normalMap,
  normalView,
  normalViewGeometry,
  normalWorldGeometry,
  positionGeometry,
  positionViewDirection,
  pow,
  smoothstep,
  texture,
  uniform,
  userData,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { dropDrawn } from '../../../engine/forgetDrawn';
import { castWith, shadowFaces } from '../detail/subpixel';
import { addContour } from '../ink/contour';
import { inked } from '../ink/hatch';
import { lampStreak } from '../lampBars';
import { brushedAlloy } from './alloy';
import type { CharacterRig } from './character';
import { HeroSkeleton } from './hero-rig';
import { type HeroMaps, heroInPlay } from './heroFile';
import { createHeroLoadout } from './heroLoadout';
import { DRAWN_BONES } from './heroStance';
import { offFloor, stripLight } from './heroStrips';
import { type HeroStudio, studioEdge, studioStreak } from './heroStudio';
import { hitLight, hitSurface } from './hitTone';
import { press } from './patina';
import { PLAYER_GLOW_COLORS, type PlayerGlowState } from './playerGlow';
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

/** The figure of play, its corners hung on the bones of `h`. */
function skinned(h: HeroSkeleton): THREE.BufferGeometry {
  const geometry = heroInPlay().geometry.clone();
  const index = geometry.getAttribute('skinIndex');
  const bone = DRAWN_BONES.map((name) => h.i(name));
  for (let i = 0; i < index.count * 4; i++) index.array[i] = bone[index.array[i] as number] as number;
  return geometry;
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

type F = Node<'float'>;
type V = Node<'vec3'>;

interface Surface {
  readonly paint: V;
  readonly rough: F;
  readonly metal: F;
  readonly lacquer: F;
  /** The cyan signal, 0 to 1. */
  readonly glow: F;
  /** How open the place is, 0 to 1: a rim of light does not reach under the helmet or between two parts. */
  readonly open: F;
}

/** What scripts/blender/hero_bake.py painted. */
function mapped(m: THREE.MeshPhysicalNodeMaterial, maps: HeroMaps): Surface {
  const orm = texture(maps.orm);
  const relief = texture(maps.normal);
  const slope = relief.xy.mul(2).sub(1);
  const deep = clamp(slope.dot(slope).oneMinus(), 0.04, 1).sqrt();
  // The map counts v upwards, the model downwards.
  m.normalNode = normalMap(vec3(slope.x, slope.y.negate(), deep).mul(0.5).add(0.5));
  m.aoNode = orm.r;
  const metal = orm.b as unknown as F;
  const rough = clamp(orm.g, 0.07, 0.95) as F;
  return {
    paint: texture(maps.color).rgb.mul(mix(float(0.45), float(1), orm.r)) as unknown as V,
    rough,
    metal,
    lacquer: smoothstep(0.24, 0.4, rough).oneMinus().mul(metal.oneMinus()) as F,
    // The packed picture lets a little relief into its third channel; only the lamps are bright.
    glow: smoothstep(0.5, 0.85, relief.b) as F,
    open: smoothstep(0.35, 0.85, orm.r) as F,
  };
}

/** Parts without maps of their own: equipment. */
function pressed(m: THREE.MeshPhysicalNodeMaterial): Surface {
  const c = attribute('color', 'vec3') as unknown as V;
  const pbr = attribute('pbr', 'vec4') as unknown as Node<'vec4'>;
  brushedAlloy(m);
  const wear = press(m, positionGeometry, 2.4);
  return {
    paint: wear ? (wear.apply(c, 0.71, true) as V) : c,
    rough: (wear ? pbr.x.add(wear.rough).clamp(0.065, 0.95) : pbr.x) as F,
    metal: pbr.y as unknown as F,
    lacquer: pbr.z as unknown as F,
    glow: pbr.w as unknown as F,
    open: float(1) as F,
  };
}

/**
 * K-04's material: the body with its maps, or the equipment without. Both take the hit flash of the object and
 * the reactive `ailmentColor` / `ailmentStrength` uniforms stored on `material.userData`; `glowOf` shares those of
 * another one. `studio`: the light of the character screen; without it, the lamps of the level and a rim all around.
 */
export function createHeroMaterial(
  maps?: HeroMaps,
  glowOf?: THREE.Material,
  studio?: HeroStudio,
): THREE.MeshPhysicalNodeMaterial {
  const m = new THREE.MeshPhysicalNodeMaterial();
  m.name = 'hero-k04';
  const flash = userData('flash', 'float') as unknown as F;

  const shared = glowOf?.userData;
  const ailmentColor = shared?.ailmentColor ?? uniform(new THREE.Color(PLAYER_GLOW_COLORS.baselineCyan));
  const ailmentStrength = shared?.ailmentStrength ?? uniform(0);
  m.userData.ailmentColor = ailmentColor;
  m.userData.ailmentStrength = ailmentStrength;

  const { paint: worn, rough, metal, lacquer, glow, open } = maps ? mapped(m, maps) : pressed(m);
  // One hard lamp throws no shadow of its own here: hollows and folds stay black by what little light reaches them.
  const paint = (studio ? worn.mul(mix(float(0.3), float(1), open)) : worn) as V;
  // The shape alone decides where the outline is: ribs and seams of the maps would light up as well.
  const fres = pow(float(1).sub(clamp(dot(normalViewGeometry, positionViewDirection), 0, 1)), 3).mul(
    open,
  ) as F;
  const outline = pow(float(1).sub(clamp(dot(normalViewGeometry, positionViewDirection), 0, 1)), 2) as F;
  const clampedStrength = clamp(ailmentStrength, 0, HERO_MAX_AILMENT_EMISSIVE) as F;
  const ailmentBlend = clamp(clampedStrength.div(0.08), 0, 1) as F;
  const accentMask = clamp(glow, 0, 1) as F;
  // A calm signal only hints at the outline, else every sewn edge of the dark suit is a cyan wire. Ailments fill it.
  const side = studio ? smoothstep(0.1, 0.7, dot(normalWorldGeometry, studio.edge)) : float(1);
  const alert = smoothstep(0.42, 0.7, clampedStrength);
  const alarm = mix(side.mul(0.3), float(1), alert);
  const edge = clampedStrength.mul(fres, alarm);
  const ailmentVec = ailmentColor as unknown as V;
  const shape = mix(normalViewGeometry, normalView, 0.3).normalize() as unknown as V;
  // The shape carries the streak; a third of the relief lets scratches break it.
  const streak = studio
    ? { light: studioStreak(studio, shape, rough), shade: float(1) }
    : lampStreak(shape, rough, paint);

  m.colorNode = hitSurface(
    paint.mul(float(1).sub(glow.min(1).mul(0.6)), streak.shade) as unknown as V,
    flash,
  );
  m.roughnessNode = rough;
  m.metalnessNode = metal;
  m.clearcoatNode = lacquer;
  m.clearcoatRoughnessNode = float(0.06);

  // Cool rim so the dark suit separates from wet dark floors; ailment glow clamped <= 0.92; hit flash on top.
  const baselineEmissive = paint.mul(glow).add(color(0x6f8fb0).mul(fres.mul(0.22)));
  const strips = maps ? stripLight(clampedStrength, !studio) : clampedStrength;
  const signal = accentMask.mul(strips);
  // The calm edge of the character screen belongs to the Zone, not to the signal.
  const ailmentEmissive = studio
    ? max(ailmentVec.mul(signal), mix(studioEdge, ailmentVec, alert).mul(edge))
    : ailmentVec.mul(max(signal, edge));
  const calm = studio ? vec3(0) : offFloor(paint, outline.mul(open) as F).mul(alert.oneMinus());
  m.emissiveNode = mix(baselineEmissive, ailmentEmissive, ailmentBlend).add(
    calm,
    streak.light.mul(open),
    hitLight(paint, flash),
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
  const geometry = skinned(hero);
  const material = createHeroMaterial(heroInPlay().maps);
  const gearMaterial = createHeroMaterial(undefined, material);
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = 'k04_body';
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.flash = 0;
  const shadow = shadowFaces(geometry);
  if (shadow) castWith(mesh, shadow);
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
  const gear = new THREE.SkinnedMesh(loadout.geometry, gearMaterial);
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
      gearMaterial.dispose();
    },
  };
}

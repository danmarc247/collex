/**
 * Trial detail patterns from `assets-src/patterns/` wired into three distinct surfaces across three Zones:
 *  - wall panels (`corroded_noir`): `hgsdf_milled_ribs`
 *  - landmark plates (`triptych_monolith`): `pd_chladni_plates`
 *  - machine housings (`ferrofluid_forge`): `nb_woven_cables`
 *
 * Each packed RGBA WebP stores (normal.x, normal.y, roughness, height) with zero hue so Zone palettes stay intact.
 * Textures are reference-counted per material and disposed automatically when the last holder disposes.
 */
import { float, mix, normalMap, texture, uv, vec2, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { FloatNode, Vec2Node, Vec3Node } from '../../../../engine/fx';
import { trackEntryAsset } from '../../entryAssets';
import type { TilesetId } from '../tilesets';

export type PatternSurfaceRole = 'wall' | 'landmark' | 'housing';

export interface PatternTrialSpec {
  readonly id: string;
  readonly role: PatternSurfaceRole;
  readonly file: string;
  readonly metres: number;
  readonly normalScale: number;
  readonly cavity: number;
  readonly roughMix: number;
}

export const PATTERN_TRIALS: Readonly<Partial<Record<TilesetId, PatternTrialSpec>>> = {
  corroded_noir: {
    id: 'hgsdf_milled_ribs',
    role: 'wall',
    file: 'assets/patterns/hgsdf_milled_ribs.webp',
    metres: 2.2,
    normalScale: 0.42,
    cavity: 0.14,
    roughMix: 0.24,
  },
  triptych_monolith: {
    id: 'pd_chladni_plates',
    role: 'landmark',
    file: 'assets/patterns/pd_chladni_plates.webp',
    metres: 1.4,
    normalScale: 0.48,
    cavity: 0.16,
    roughMix: 0.28,
  },
  ferrofluid_forge: {
    id: 'nb_woven_cables',
    role: 'housing',
    file: 'assets/patterns/nb_woven_cables.webp',
    metres: 0.9,
    normalScale: 0.45,
    cavity: 0.15,
    roughMix: 0.26,
  },
};

/** Returns the packed pattern file needed by a Zone, or null if none is active there. */
export function patternFileForZone(id: TilesetId): string | null {
  return PATTERN_TRIALS[id]?.file ?? null;
}

interface SharedEntry {
  texture: THREE.Texture;
  holders: number;
}

const cache = new Map<string, SharedEntry>();
const loading = new Set<Promise<void>>();

/** Settles when every pattern asked for so far has arrived. A measurement before that sees a bare wall. */
export const patternsArrived = async (): Promise<void> => void (await Promise.all(loading));

function acquirePattern(file: string, material: THREE.Material): THREE.Texture | null {
  if (typeof document === 'undefined' || !document.createElementNS) return null;
  let entry = cache.get(file);
  if (!entry) {
    let done = (): void => {};
    const arrival = new Promise<void>((resolve) => {
      done = resolve;
    });
    loading.add(arrival);
    trackEntryAsset(arrival);
    void arrival.then(() => loading.delete(arrival));
    const tex = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}${file}`, done, undefined, done);
    tex.name = `pattern-${file}`;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = 4;
    entry = { texture: tex, holders: 0 };
    cache.set(file, entry);
  }
  entry.holders++;
  const held = entry;
  function release() {
    material.removeEventListener('dispose', release);
    if (--held.holders === 0) {
      held.texture.dispose();
      cache.delete(file);
    }
  }
  material.addEventListener('dispose', release);
  return entry.texture;
}

/**
 * Applies the wall-panel detail pattern for a trial Zone onto wall color, roughness, and normal.
 * Returns updated nodes; leaves non-trial Zones untouched.
 */
export function applyWallPattern(
  material: THREE.MeshStandardNodeMaterial,
  tilesetId: TilesetId | undefined,
  along: Vec2Node,
  color: Vec3Node,
  rough: FloatNode,
): { color: Vec3Node; rough: FloatNode; normalSlope: Vec2Node | null } {
  const spec = tilesetId ? PATTERN_TRIALS[tilesetId] : undefined;
  if (spec?.role !== 'wall') return { color, rough, normalSlope: null };
  const map = acquirePattern(spec.file, material);
  if (!map) return { color, rough, normalSlope: null };
  const sample = texture(map, along.div(spec.metres));
  // Neutral cavity modulation (no hue shift) + micro-roughness + tangent-space slope delta.
  const cav = mix(float(1 - spec.cavity), float(1 + spec.cavity * 0.4), sample.a);
  const nextColor = color.mul(cav) as Vec3Node;
  const nextRough = rough.add(sample.b.sub(0.55).mul(spec.roughMix)).clamp(0.16, 0.96) as FloatNode;
  const normalSlope = sample.rg.sub(0.5).mul(spec.normalScale) as unknown as Vec2Node;
  return { color: nextColor, rough: nextRough, normalSlope };
}

/**
 * Applies a landmark-plate or machine-housing detail pattern to an existing `MeshStandardNodeMaterial`
 * created by `fieldSurface(...)`. Leaves non-trial Zones untouched.
 */
export function applyObjectPattern(
  material: THREE.MeshStandardNodeMaterial,
  tilesetId: TilesetId | undefined,
  role: 'landmark' | 'housing',
): void {
  const spec = tilesetId ? PATTERN_TRIALS[tilesetId] : undefined;
  if (!spec || spec.role !== role) return;
  const map = acquirePattern(spec.file, material);
  if (!map) return;
  const sample = texture(map, uv().mul(1 / spec.metres));
  const cav = mix(float(1 - spec.cavity), float(1 + spec.cavity * 0.4), sample.a);
  if (material.colorNode) {
    const prev = material.colorNode as unknown as { rgb: Vec3Node };
    material.colorNode = vec4(prev.rgb.mul(cav), 1);
  }
  if (material.roughnessNode) {
    const prevR = material.roughnessNode as unknown as FloatNode;
    material.roughnessNode = prevR.add(sample.b.sub(0.55).mul(spec.roughMix)).clamp(0.08, 0.97);
  }
  material.normalNode = normalMap(vec3(sample.rg, 1), vec2(spec.normalScale));
}

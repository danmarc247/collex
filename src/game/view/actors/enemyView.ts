/**
 * Sector 01 Enemy View & Elite Rim Lighting Rig (`src/game/view/actors/enemyView.ts`).
 *
 * Batches all 5 Sector 01 enemy archetypes (`standin`, `runner`, `drone`, `enforcer`, `heretic`)
 * into one `THREE.InstancedMesh` per archetype plus one shared elite rim-aura `InstancedMesh`
 * (<= 6 draw calls total, well under the 10-draw-call budget, with zero per-frame allocations).
 *
 * Imports strictly from `three/webgpu` (zero bare `three` imports, zero WebGLRenderer).
 */
import * as THREE from 'three/webgpu';
import { ACT2_AFFIX_DEFS, type Act2AffixId, resolveAct2Affix } from '../../../sim/enemies/act2FoundryRoster';
import {
  AFFIX_DEFS,
  type AffixId,
  ENEMY_ROSTER,
  resolveAffix,
  SECTOR1_ENEMY_KINDS,
  type Sector1EnemyKind,
} from '../../../sim/enemies/roster';

const { TSL } = THREE;

export const ELITE_VISUAL_SCALE = 1.2;
export const DEFAULT_MAX_ENEMIES = 64;
export const MAX_SECTOR1_ENEMY_DRAW_CALLS = 10;

const ELITE_RIM_STRENGTH = 1.85;
const TELEGRAPH_RIM_STRENGTH = 0.65;
const DEFAULT_ELITE_RIM_COLOR = 0xffb347;

function parseHex6(hex: string): number {
  const start = hex.charCodeAt(0) === 35 ? 1 : 0;
  if (hex.length - start !== 6) return DEFAULT_ELITE_RIM_COLOR;
  let value = 0;
  for (let i = 0; i < 6; i++) {
    const c = hex.charCodeAt(start + i);
    let nibble = -1;
    if (c >= 48 && c <= 57) nibble = c - 48;
    else if (c >= 65 && c <= 70) nibble = c - 55;
    else if (c >= 97 && c <= 102) nibble = c - 87;
    if (nibble < 0) return DEFAULT_ELITE_RIM_COLOR;
    value = (value << 4) | nibble;
  }
  return value >>> 0;
}

/**
 * Distinct high-contrast emissive hex colors for every Sector 01 elite affix,
 * synchronized with `AFFIX_DEFS[*].rimColor` and the Sector 01 neon-noir palette.
 */
export const ELITE_AFFIX_RIM_COLORS: Readonly<Record<AffixId, number>> = {
  thermal_slag: parseHex6(AFFIX_DEFS.thermal_slag.rimColor),
  arc_conductor: parseHex6(AFFIX_DEFS.arc_conductor.rimColor),
  corrosive_leak: parseHex6(AFFIX_DEFS.corrosive_leak.rimColor),
  armored_bulwark: parseHex6(AFFIX_DEFS.armored_bulwark.rimColor),
  pack_commander: parseHex6(AFFIX_DEFS.pack_commander.rimColor),
  volatile_sump: parseHex6(AFFIX_DEFS.volatile_sump.rimColor),
} as const;

/**
 * Distinct high-contrast emissive hex colors for every Sector 02 Act II affix,
 * synchronized with `ACT2_AFFIX_DEFS[*].rimColor`.
 */
export const ACT2_AFFIX_RIM_COLORS: Readonly<Record<Act2AffixId, number>> = {
  volatile: parseHex6(ACT2_AFFIX_DEFS.volatile.rimColor),
  vampiric: parseHex6(ACT2_AFFIX_DEFS.vampiric.rimColor),
  shielded: parseHex6(ACT2_AFFIX_DEFS.shielded.rimColor),
  phased: parseHex6(ACT2_AFFIX_DEFS.phased.rimColor),
  ferrofluid_surge: parseHex6(ACT2_AFFIX_DEFS.ferrofluid_surge.rimColor),
  thermal_crucible: parseHex6(ACT2_AFFIX_DEFS.thermal_crucible.rimColor),
} as const;

/** Resolves an Act II affix id/name/alias to its rim color hex, or `null` when unknown. */
export function resolveAct2AffixRimHex(affixKey: string | null | undefined): number | null {
  if (!affixKey) return null;
  if (affixKey in ACT2_AFFIX_RIM_COLORS) {
    return ACT2_AFFIX_RIM_COLORS[affixKey as Act2AffixId];
  }
  const resolved = resolveAct2Affix(affixKey);
  return resolved ? ACT2_AFFIX_RIM_COLORS[resolved.id] : null;
}

export interface EnemyViewEntry {
  readonly id?: number;
  readonly kind: Sector1EnemyKind;
  readonly state?: string;
  readonly x: number;
  readonly y?: number;
  readonly z: number;
  readonly vx?: number;
  readonly vz?: number;
  readonly facing?: number;
  readonly radius?: number;
  readonly elite?: boolean;
  readonly affix?: string | null;
  readonly affixId?: AffixId | string | null;
  readonly rimColor?: string | null;
  readonly telegraphing?: boolean;
}

export interface Sector1EnemyViewPool {
  readonly group: THREE.Group;
  readonly maxEnemies: number;
  readonly batches: Readonly<Record<Sector1EnemyKind, THREE.InstancedMesh>>;
  readonly eliteRimBatch: THREE.InstancedMesh;
  sync(enemies: readonly EnemyViewEntry[]): void;
  activeDrawCalls(): number;
  activeInstanceCount(): number;
  dispose(): void;
}

interface PrimitivePart {
  geo: THREE.BufferGeometry;
  p?: [number, number, number];
  r?: [number, number, number];
  s?: [number, number, number];
}

function buildMergedGeometry(parts: readonly PrimitivePart[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const tmpP = new THREE.Vector3();
  const tmpE = new THREE.Euler();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3();
  const mtx = new THREE.Matrix4();

  for (const part of parts) {
    const nonIndexed = part.geo.index ? part.geo.toNonIndexed() : part.geo;
    mtx.compose(
      tmpP.set(...(part.p ?? [0, 0, 0])),
      tmpQ.setFromEuler(tmpE.set(...(part.r ?? [0, 0, 0]))),
      tmpS.set(...(part.s ?? [1, 1, 1])),
    );
    nonIndexed.applyMatrix4(mtx);
    nonIndexed.computeVertexNormals();
    const pAttr = nonIndexed.attributes.position as THREE.BufferAttribute;
    const nAttr = nonIndexed.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < pAttr.count; i++) {
      pos.push(pAttr.getX(i), pAttr.getY(i), pAttr.getZ(i));
      nor.push(nAttr.getX(i), nAttr.getY(i), nAttr.getZ(i));
    }
    if (nonIndexed !== part.geo) nonIndexed.dispose();
    part.geo.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  merged.computeBoundingSphere();
  return merged;
}

function createArchetypeGeometry(kind: Sector1EnemyKind): THREE.BufferGeometry {
  let geo: THREE.BufferGeometry;
  switch (kind) {
    case 'standin':
      // Humanoid stand-in: upright chassis + angular visor helm + shoulder bar
      geo = buildMergedGeometry([
        { geo: new THREE.CylinderGeometry(0.24, 0.2, 0.95, 6), p: [0, 0.55, 0] },
        { geo: new THREE.BoxGeometry(0.54, 0.18, 0.26), p: [0, 0.95, 0] },
        { geo: new THREE.OctahedronGeometry(0.2, 0), p: [0, 1.24, 0] },
      ]);
      break;
    case 'runner':
      // Hunched sprinter: forward-pitched fuselage + swept dorsal fin
      geo = buildMergedGeometry([
        { geo: new THREE.ConeGeometry(0.24, 0.9, 5), p: [0, 0.62, 0.08], r: [0.48, 0, 0] },
        { geo: new THREE.BoxGeometry(0.32, 0.22, 0.42), p: [0, 0.86, -0.06], r: [0.35, 0, 0] },
        { geo: new THREE.ConeGeometry(0.12, 0.42, 4), p: [0, 1.06, -0.18], r: [-0.55, 0, 0] },
      ]);
      break;
    case 'drone':
      // Hover orb: elevated core + equatorial stabilizer halo
      geo = buildMergedGeometry([
        { geo: new THREE.OctahedronGeometry(0.3, 1), p: [0, 1.15, 0] },
        { geo: new THREE.TorusGeometry(0.4, 0.045, 5, 14), p: [0, 1.15, 0], r: [Math.PI / 2, 0, 0] },
      ]);
      break;
    case 'enforcer':
      // Heavy shield rig: wide armored hull + heavy pauldrons + forward bulwark plate
      geo = buildMergedGeometry([
        { geo: new THREE.CylinderGeometry(0.38, 0.34, 1.15, 6), p: [0, 0.65, 0] },
        { geo: new THREE.BoxGeometry(0.86, 0.26, 0.42), p: [0, 1.08, 0] },
        { geo: new THREE.BoxGeometry(0.58, 0.72, 0.14), p: [0, 0.74, 0.34] },
        { geo: new THREE.BoxGeometry(0.34, 0.24, 0.28), p: [0, 1.34, 0.04] },
      ]);
      break;
    case 'heretic':
      // Robed caster: tall tapered cloak + floating spire crest
      geo = buildMergedGeometry([
        { geo: new THREE.ConeGeometry(0.34, 1.25, 6), p: [0, 0.65, 0] },
        { geo: new THREE.OctahedronGeometry(0.18, 0), p: [0, 1.34, 0] },
        { geo: new THREE.ConeGeometry(0.11, 0.46, 4), p: [0, 1.66, 0] },
      ]);
      break;
  }
  geo.name = `sector1_enemy_geo_${kind}`;
  return geo;
}

function createArchetypeMaterial(
  kind: Sector1EnemyKind,
  rimStrengthAttr: THREE.InstancedBufferAttribute,
): THREE.MeshStandardNodeMaterial {
  const material = new THREE.MeshStandardNodeMaterial({
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.48,
  });
  material.name = `sector1_enemy_mat_${kind}`;

  const rimStrength = TSL.instancedDynamicBufferAttribute(rimStrengthAttr, 'float');
  const ndotv = TSL.clamp(TSL.abs(TSL.dot(TSL.normalView, TSL.positionViewDirection)), 0, 1);
  const fresnel = TSL.pow(TSL.float(1).sub(ndotv), 2.2);
  // Modulates per-instance color (from InstancedMesh.setColorAt) along silhouette edges.
  material.emissiveNode = TSL.instanceColor
    .mul(fresnel)
    .mul(rimStrength as unknown as ReturnType<typeof TSL.float>);

  return material;
}

function createEliteRimGeometry(): THREE.BufferGeometry {
  const geo = new THREE.TorusGeometry(0.56, 0.05, 6, 18);
  geo.rotateX(Math.PI / 2);
  geo.name = 'sector1_elite_rim_geo';
  return geo;
}

function createEliteRimMaterial(): THREE.MeshStandardNodeMaterial {
  const material = new THREE.MeshStandardNodeMaterial({
    color: 0xffffff,
    roughness: 0.2,
    metalness: 0.1,
  });
  material.name = 'sector1_elite_rim_mat';
  material.emissiveNode = TSL.instanceColor.mul(1.8);
  return material;
}

function isAffixId(value: string): value is AffixId {
  return value in ELITE_AFFIX_RIM_COLORS;
}

function resolveEnemyRimHex(enemy: EnemyViewEntry): number {
  if (enemy.affixId && isAffixId(enemy.affixId)) {
    return ELITE_AFFIX_RIM_COLORS[enemy.affixId];
  }
  if (enemy.affix) {
    const resolved = resolveAffix(enemy.affix);
    if (resolved) return ELITE_AFFIX_RIM_COLORS[resolved.id];
  }
  if (enemy.rimColor) {
    return parseHex6(enemy.rimColor);
  }
  return DEFAULT_ELITE_RIM_COLOR;
}

/**
 * Creates a pooled, instanced view rig for all 5 Sector 01 enemy archetypes and elite rim halos.
 * Keeps active rendering within `<= 6` draw calls (`<= 10` budget) with zero per-frame allocations.
 */
export function createSector1EnemyViewPool(
  maxEnemies = DEFAULT_MAX_ENEMIES,
  parent?: THREE.Object3D | null,
): Sector1EnemyViewPool {
  const capacity = Math.max(1, Math.floor(maxEnemies));
  const group = new THREE.Group();
  group.name = 'sector1_enemy_view_pool';
  if (parent) parent.add(group);

  const baseColors = {} as Record<Sector1EnemyKind, THREE.Color>;
  const rimAttrs = {} as Record<Sector1EnemyKind, THREE.InstancedBufferAttribute>;
  const batches = {} as Record<Sector1EnemyKind, THREE.InstancedMesh>;
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.MeshStandardNodeMaterial[] = [];

  for (const kind of SECTOR1_ENEMY_KINDS) {
    const baseColor = new THREE.Color(ENEMY_ROSTER[kind].baseColor);
    baseColors[kind] = baseColor;

    const rimAttr = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
    rimAttr.setUsage(THREE.DynamicDrawUsage);
    rimAttrs[kind] = rimAttr;

    const geo = createArchetypeGeometry(kind);
    const mat = createArchetypeMaterial(kind, rimAttr);
    geometries.push(geo);
    materials.push(mat);

    const mesh = new THREE.InstancedMesh(geo, mat, capacity);
    mesh.name = `sector1_enemy_batch_${kind}`;
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    // Pre-allocate instanceColor buffer once at construction time so sync() stays allocation-free.
    for (let i = 0; i < capacity; i++) {
      mesh.setColorAt(i, baseColor);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    batches[kind] = mesh;
    group.add(mesh);
  }

  const eliteRimGeo = createEliteRimGeometry();
  const eliteRimMat = createEliteRimMaterial();
  geometries.push(eliteRimGeo);
  materials.push(eliteRimMat);

  const eliteRimBatch = new THREE.InstancedMesh(eliteRimGeo, eliteRimMat, capacity);
  eliteRimBatch.name = 'sector1_elite_rim_batch';
  eliteRimBatch.count = 0;
  eliteRimBatch.visible = false;
  eliteRimBatch.frustumCulled = false;
  eliteRimBatch.castShadow = false;
  eliteRimBatch.receiveShadow = false;

  const defaultEliteColor = new THREE.Color(DEFAULT_ELITE_RIM_COLOR);
  for (let i = 0; i < capacity; i++) {
    eliteRimBatch.setColorAt(i, defaultEliteColor);
  }
  if (eliteRimBatch.instanceColor) eliteRimBatch.instanceColor.needsUpdate = true;
  group.add(eliteRimBatch);

  // Pre-allocated scratch state for zero-allocation sync().
  const counts: Record<Sector1EnemyKind, number> = {
    standin: 0,
    runner: 0,
    drone: 0,
    enforcer: 0,
    heretic: 0,
  };
  const tmpPos = new THREE.Vector3();
  const tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3(1, 1, 1);
  const tmpMatrix = new THREE.Matrix4();
  const tmpColor = new THREE.Color();

  let disposed = false;

  return {
    group,
    maxEnemies: capacity,
    batches,
    eliteRimBatch,

    sync(enemies) {
      if (disposed) return;

      for (let k = 0; k < SECTOR1_ENEMY_KINDS.length; k++) {
        const kind = SECTOR1_ENEMY_KINDS[k];
        if (kind) counts[kind] = 0;
      }
      let eliteCount = 0;

      for (let i = 0; i < enemies.length; i++) {
        const enemy = enemies[i];
        if (!enemy || enemy.state === 'dead') continue;
        const kind = enemy.kind;
        const batch = batches[kind];
        if (!batch) continue;

        const idx = counts[kind];
        if (idx >= capacity) continue;
        counts[kind] = idx + 1;

        const isElite = Boolean(enemy.elite || enemy.affixId || enemy.affix);
        const scale = isElite ? ELITE_VISUAL_SCALE : 1;
        const y = enemy.y ?? 0;

        let yaw = 0;
        if (enemy.facing !== undefined) {
          yaw = enemy.facing;
        } else {
          const vx = enemy.vx ?? 0;
          const vz = enemy.vz ?? 0;
          if (vx !== 0 || vz !== 0) {
            yaw = Math.atan2(vx, vz);
          }
        }

        tmpPos.set(enemy.x, y, enemy.z);
        tmpEuler.set(0, yaw, 0);
        tmpQuat.setFromEuler(tmpEuler);
        tmpScale.set(scale, scale, scale);
        tmpMatrix.compose(tmpPos, tmpQuat, tmpScale);
        batch.setMatrixAt(idx, tmpMatrix);

        const rimAttr = rimAttrs[kind];
        if (isElite) {
          const rimHex = resolveEnemyRimHex(enemy);
          tmpColor.setHex(rimHex);
          batch.setColorAt(idx, tmpColor);
          rimAttr.setX(idx, ELITE_RIM_STRENGTH);

          if (eliteCount < capacity) {
            const baseRadius = ENEMY_ROSTER[kind].radius;
            const ringScale = ELITE_VISUAL_SCALE * (baseRadius / 0.4);
            tmpPos.set(enemy.x, y + 0.08, enemy.z);
            tmpQuat.identity();
            tmpScale.set(ringScale, 1, ringScale);
            tmpMatrix.compose(tmpPos, tmpQuat, tmpScale);
            eliteRimBatch.setMatrixAt(eliteCount, tmpMatrix);
            eliteRimBatch.setColorAt(eliteCount, tmpColor);
            eliteCount += 1;
          }
        } else {
          batch.setColorAt(idx, baseColors[kind]);
          rimAttr.setX(idx, enemy.telegraphing ? TELEGRAPH_RIM_STRENGTH : 0);
        }
      }

      for (let k = 0; k < SECTOR1_ENEMY_KINDS.length; k++) {
        const kind = SECTOR1_ENEMY_KINDS[k];
        if (!kind) continue;
        const batch = batches[kind];
        const count = counts[kind];
        batch.count = count;
        batch.visible = count > 0;
        if (count > 0) {
          batch.instanceMatrix.needsUpdate = true;
          if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
          rimAttrs[kind].needsUpdate = true;
        }
      }

      eliteRimBatch.count = eliteCount;
      eliteRimBatch.visible = eliteCount > 0;
      if (eliteCount > 0) {
        eliteRimBatch.instanceMatrix.needsUpdate = true;
        if (eliteRimBatch.instanceColor) eliteRimBatch.instanceColor.needsUpdate = true;
      }
    },

    activeDrawCalls() {
      if (disposed) return 0;
      let calls = 0;
      for (let k = 0; k < SECTOR1_ENEMY_KINDS.length; k++) {
        const kind = SECTOR1_ENEMY_KINDS[k];
        if (kind && batches[kind].count > 0) calls += 1;
      }
      if (eliteRimBatch.count > 0) calls += 1;
      return calls;
    },

    activeInstanceCount() {
      if (disposed) return 0;
      let total = 0;
      for (let k = 0; k < SECTOR1_ENEMY_KINDS.length; k++) {
        const kind = SECTOR1_ENEMY_KINDS[k];
        if (kind) total += batches[kind].count;
      }
      return total;
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      for (let k = 0; k < SECTOR1_ENEMY_KINDS.length; k++) {
        const kind = SECTOR1_ENEMY_KINDS[k];
        if (!kind) continue;
        const batch = batches[kind];
        batch.count = 0;
        batch.visible = false;
        batch.dispose();
      }
      eliteRimBatch.count = 0;
      eliteRimBatch.visible = false;
      eliteRimBatch.dispose();

      for (const geo of geometries) geo.dispose();
      for (const mat of materials) mat.dispose();
      group.clear();
      group.removeFromParent();
    },
  };
}

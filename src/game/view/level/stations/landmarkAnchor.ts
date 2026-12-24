/**
 * Biome-matched 3D Landmark Anchor (`TILESET_LANDMARKS[tileset.id].landmarkGlb`, plus
 * optional secondary biome landmarks such as `grit_ventilation_shaft.glb` for `corroded_noir`).
 *
 * Loads the resolved landmark GLB asynchronously, merges all sub-meshes into a single
 * normalized BufferGeometry (normally 3.2 m high, grounded at y = 0) with either baked per-vertex
 * color/emissive/PBR attributes or a shared single-atlas PBR material so the landmark always
 * renders in 1 draw call (`castShadow = false`, `matrixAutoUpdate = false`). Placed near the
 * level's focal, anchor, or exit room and guaranteed clear of the player's walkable spawn.
 */
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { floatGeometry } from '../../../../engine/assets';
import { glowsLikeALamp } from '../../../../engine/glow';
import { HEX_DIRS, hexToWorld, worldToHex } from '../../../../sim/core';
import { cellIndex, type Level, type Room, Tile } from '../../../../sim/level';
import { TILESET_LANDMARKS } from '../murals';
import type { TilesetId, TilesetSpec } from '../tilesets';
import { landmarkHeight } from './landmarkHeight';

/** Secondary brutalist / architectural landmark options selected deterministically per seed/depth. */
export const SECONDARY_LANDMARKS: Partial<Record<TilesetId, string>> = {
  corroded_noir: '/assets/landmarks/grit_ventilation_shaft.glb',
  subdeck_media: '/assets/landmarks/grit_arch_drain_culvert.glb',
  cyanotype_vault: '/assets/landmarks/grit_concrete_sluice.glb',
  sodium_lightbox: '/assets/landmarks/sodium_lamp_rack.glb',
  ferrofluid_forge: '/assets/landmarks/ferrofluid_poles.glb',
  amber_dew: '/assets/landmarks/amber_comb_wall.glb',
  bloom_gallery: '/assets/landmarks/bloom_petal_fan.glb',
  triptych_monolith: '/assets/landmarks/triptych_hinge.glb',
  polarized_prism: '/assets/landmarks/prism_tower.glb',
  white_void: '/assets/landmarks/void_door_frame.glb',
  schematic_vellum: '/assets/landmarks/vellum_drafting_board.glb',
  frost_monolith: '/assets/landmarks/frost_fracture_cluster.glb',
  splintered_web: '/assets/landmarks/web_tension_ring.glb',
  astrolabe_abyss: '/assets/landmarks/astrolabe_dial_stand.glb',
  synaptic_cortex: '/assets/landmarks/synaptic_trunk.glb',
};

export interface LandmarkAnchorPart {
  readonly mesh: THREE.Mesh | null;
  dispose(): void;
}

export interface LandmarkPlacement {
  readonly x: number;
  readonly z: number;
  readonly rotY: number;
}

interface TexturedMaterialTemplate {
  readonly color: THREE.Color;
  readonly map: THREE.Texture | null;
  readonly normalMap: THREE.Texture | null;
  readonly normalScale: THREE.Vector2;
  readonly roughnessMap: THREE.Texture | null;
  readonly metalnessMap: THREE.Texture | null;
  readonly emissiveMap: THREE.Texture | null;
  readonly emissive: THREE.Color;
  readonly emissiveIntensity: number;
  readonly roughness: number;
  readonly metalness: number;
  readonly side: THREE.Side;
}

interface LandmarkGeometryTemplate {
  readonly geometry: THREE.BufferGeometry;
  readonly texturedMaterial: TexturedMaterialTemplate | null;
}

let gltfLoader: GLTFLoader | null = null;
const geometryCache = new Map<string, Promise<LandmarkGeometryTemplate | null>>();

function getLoader(): GLTFLoader {
  if (!gltfLoader) {
    gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  }
  return gltfLoader;
}

function runtimeUrlFor(glbPath: string): string {
  const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${glbPath.replace(/^public\/?/, '').replace(/^\//, '')}`;
}

/**
 * Resolves the active landmark GLB path for a level and tileset.
 * For tilesets with a registered secondary landmark (e.g. `corroded_noir` ->
 * `/assets/landmarks/grit_ventilation_shaft.glb`), alternates deterministically using
 * bit 1 of `level.seed` plus `level.depth` so both primary and secondary landmarks appear
 * naturally across runs.
 */
export function resolveLandmarkGlb(level: Level, tileset: TilesetSpec): string | null {
  const primary = TILESET_LANDMARKS[tileset.id]?.landmarkGlb ?? null;
  const secondary = SECONDARY_LANDMARKS[tileset.id] ?? null;
  if (secondary && ((Math.abs(level.seed >> 1) + Math.abs(level.depth)) & 1) === 1) {
    return secondary;
  }
  return primary;
}

function hasPbrTextures(mat: THREE.Material | undefined): mat is THREE.MeshStandardMaterial {
  const std = mat as THREE.MeshStandardMaterial | undefined;
  if (!std) return false;
  return Boolean(std.map || std.emissiveMap || std.normalMap || std.roughnessMap || std.metalnessMap);
}

function extractTexturedTemplate(mat: THREE.MeshStandardMaterial): TexturedMaterialTemplate {
  return {
    color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
    map: mat.map ?? null,
    normalMap: mat.normalMap ?? null,
    normalScale: mat.normalScale ? mat.normalScale.clone() : new THREE.Vector2(1, 1),
    roughnessMap: mat.roughnessMap ?? null,
    metalnessMap: mat.metalnessMap ?? null,
    emissiveMap: mat.emissiveMap ?? null,
    emissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0x000000),
    emissiveIntensity: typeof mat.emissiveIntensity === 'number' ? mat.emissiveIntensity : 1,
    roughness: typeof mat.roughness === 'number' ? mat.roughness : 1,
    metalness: typeof mat.metalness === 'number' ? mat.metalness : 0,
    side: mat.side ?? THREE.FrontSide,
  };
}

function createTexturedLandmarkMaterial(
  tilesetId: TilesetId,
  tpl: TexturedMaterialTemplate,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({
    color: tpl.color.clone(),
    map: tpl.map,
    normalMap: tpl.normalMap,
    normalScale: tpl.normalScale.clone(),
    roughnessMap: tpl.roughnessMap,
    metalnessMap: tpl.metalnessMap,
    emissiveMap: tpl.emissiveMap,
    emissive: tpl.emissive.clone(),
    emissiveIntensity: tpl.emissiveIntensity,
    roughness: tpl.roughness,
    metalness: tpl.metalness,
    side: tpl.side,
  });
  mat.name = `landmark-anchor-${tilesetId}-atlas`;
  return mat;
}

function bakeMaterialAttributes(
  geo: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[],
): void {
  const vCount = geo.getAttribute('position').count;
  const colors = new Float32Array(vCount * 3);
  const emissives = new Float32Array(vCount * 3);
  const pbrs = new Float32Array(vCount * 2);

  const fillRange = (start: number, count: number, mat: THREE.Material | undefined) => {
    const std = mat as THREE.MeshStandardMaterial | undefined;
    const col = std?.color;
    const r = col ? col.r : 0.5;
    const g = col ? col.g : 0.5;
    const b = col ? col.b : 0.5;
    const em = std?.emissive;
    const ei = typeof std?.emissiveIntensity === 'number' ? std.emissiveIntensity : 1;
    const er = em ? em.r * ei : 0;
    const eg = em ? em.g * ei : 0;
    const eb = em ? em.b * ei : 0;
    const rough = typeof std?.roughness === 'number' ? std.roughness : 0.6;
    const metal = typeof std?.metalness === 'number' ? std.metalness : 0.2;
    const end = Math.min(vCount, start + count);
    for (let v = start; v < end; v++) {
      const i3 = v * 3;
      colors[i3] = r;
      colors[i3 + 1] = g;
      colors[i3 + 2] = b;
      emissives[i3] = er;
      emissives[i3 + 1] = eg;
      emissives[i3 + 2] = eb;
      const i2 = v * 2;
      pbrs[i2] = rough;
      pbrs[i2 + 1] = metal;
    }
  };

  if (Array.isArray(material) && geo.groups.length > 0) {
    for (const grp of geo.groups) {
      const mat = material[grp.materialIndex ?? 0];
      const count = grp.count === Infinity ? vCount - grp.start : grp.count;
      fillRange(grp.start, count, mat);
    }
  } else {
    const mat = Array.isArray(material) ? material[0] : material;
    fillRange(0, vCount, mat);
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aEmissive', new THREE.BufferAttribute(emissives, 3));
  geo.setAttribute('aPbr', new THREE.BufferAttribute(pbrs, 2));
}

function ensureUvAttribute(geo: THREE.BufferGeometry): void {
  if (geo.getAttribute('uv')) return;
  const vCount = geo.getAttribute('position').count;
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vCount * 2), 2));
}

/** Reads a landmark file as one geometry of the full landmark height. */
export function loadMergedLandmarkTemplate(glbPath: string): Promise<LandmarkGeometryTemplate | null> {
  let cached = geometryCache.get(glbPath);
  if (!cached) {
    cached = getLoader()
      .loadAsync(runtimeUrlFor(glbPath))
      .then((gltf) => {
        gltf.scene.updateMatrixWorld(true);
        const meshes: THREE.Mesh[] = [];
        const uniqueMaterials = new Set<THREE.Material>();
        gltf.scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh || !mesh.geometry) return;
          meshes.push(mesh);
          if (Array.isArray(mesh.material)) {
            for (const m of mesh.material) {
              if (m) uniqueMaterials.add(m);
            }
          } else if (mesh.material) {
            uniqueMaterials.add(mesh.material);
          }
        });
        if (meshes.length === 0) return null;

        const singleMat = uniqueMaterials.size === 1 ? [...uniqueMaterials][0] : undefined;
        const texturedMat = hasPbrTextures(singleMat) ? singleMat : null;

        const parts: THREE.BufferGeometry[] = [];
        for (const mesh of meshes) {
          const part = floatGeometry(
            mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone(),
          );
          part.applyMatrix4(mesh.matrixWorld);
          if (!part.getAttribute('normal')) part.computeVertexNormals();
          if (texturedMat) {
            ensureUvAttribute(part);
            for (const attrName of Object.keys(part.attributes)) {
              if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
                part.deleteAttribute(attrName);
              }
            }
          } else if (
            part.hasAttribute('_emissive') &&
            part.hasAttribute('_pbr') &&
            part.hasAttribute('color')
          ) {
            // GLTFLoader lowercases custom semantics. Use the same attributes as the legacy bake below.
            part.setAttribute('aEmissive', part.getAttribute('_emissive'));
            part.setAttribute('aPbr', part.getAttribute('_pbr'));
            part.deleteAttribute('_emissive');
            part.deleteAttribute('_pbr');
          } else {
            for (const attrName of Object.keys(part.attributes)) {
              if (attrName !== 'position' && attrName !== 'normal') {
                part.deleteAttribute(attrName);
              }
            }
            bakeMaterialAttributes(part, mesh.material);
          }
          parts.push(part);
        }

        const merged = mergeGeometries(parts, false);
        for (const p of parts) p.dispose();
        if (!merged) return null;

        merged.computeBoundingBox();
        const box = merged.boundingBox;
        if (box) {
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const scale = landmarkHeight(glbPath) / Math.max(0.1, size.y);
          merged.translate(-center.x, -box.min.y, -center.z);
          merged.scale(scale, scale, scale);
        }
        merged.computeBoundingBox();
        merged.computeBoundingSphere();
        return {
          geometry: merged,
          texturedMaterial: texturedMat ? extractTexturedTemplate(texturedMat) : null,
        };
      })
      .catch(() => null);
    geometryCache.set(glbPath, cached);
  }
  return cached;
}

function createLandmarkMaterial(tilesetId: TilesetSpec['id']): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = `landmark-anchor-${tilesetId}`;
  const base = attribute('color', 'vec3');
  const emissive = attribute('aEmissive', 'vec3');
  const pbr = attribute('aPbr', 'vec2');
  mat.colorNode = vec4(base, 1);
  mat.emissiveNode = emissive;
  glowsLikeALamp(mat);
  mat.roughnessNode = pbr.x;
  mat.metalnessNode = pbr.y;
  return mat;
}

function roomContains(room: Room, col: number, row: number): boolean {
  return col >= room.x && col < room.x + room.w && row >= room.y && row < room.y + room.h;
}

function pickFocalTarget(level: Level): { room: Room | null; x: number; z: number } {
  const gateStation = level.stations.find((s) => s.kind === 'gate');
  if (gateStation) {
    const gateHex = worldToHex(gateStation.x, gateStation.z);
    const gateRoom = level.rooms.find((r) => roomContains(r, gateHex.col, gateHex.row)) ?? null;
    return { room: gateRoom, x: gateStation.x, z: gateStation.z };
  }

  const exitRoom = level.rooms.find((r) => r.kind === 'exit');
  if (exitRoom) {
    const c = hexToWorld(Math.floor(exitRoom.x + exitRoom.w / 2), Math.floor(exitRoom.y + exitRoom.h / 2));
    return { room: exitRoom, x: c.x, z: c.z };
  }

  const anchorRoom = level.rooms.find((r) => r.anchor && r.kind !== 'start');
  if (anchorRoom) {
    const c = hexToWorld(
      Math.floor(anchorRoom.x + anchorRoom.w / 2),
      Math.floor(anchorRoom.y + anchorRoom.h / 2),
    );
    return { room: anchorRoom, x: c.x, z: c.z };
  }

  const bossRoom = level.rooms.find((r) => r.kind === 'boss' || r.kind === 'elite');
  if (bossRoom) {
    const c = hexToWorld(Math.floor(bossRoom.x + bossRoom.w / 2), Math.floor(bossRoom.y + bossRoom.h / 2));
    return { room: bossRoom, x: c.x, z: c.z };
  }

  const exitStation = level.stations.find((s) => s.kind === 'exit');
  if (exitStation) {
    return { room: null, x: exitStation.x, z: exitStation.z };
  }

  const firstRoom = level.rooms[0];
  if (firstRoom) {
    const c = hexToWorld(
      Math.floor(firstRoom.x + firstRoom.w / 2),
      Math.floor(firstRoom.y + firstRoom.h / 2),
    );
    return { room: firstRoom, x: c.x, z: c.z };
  }

  return { room: null, x: level.exit.x, z: level.exit.z };
}

/** Whether any point lies closer than `min`. */
function anyCloser(
  x: number,
  z: number,
  min: number,
  pts: readonly { readonly x: number; readonly z: number }[],
): boolean {
  if (min <= 0) return false;
  for (const p of pts) {
    const dx = x - p.x;
    const dz = z - p.z;
    if (Math.abs(dx) < min && Math.abs(dz) < min && Math.hypot(dx, dz) < min) return true;
  }
  return false;
}

/**
 * Selects a walkable floor cell near the level's focal/anchor/exit room that is
 * guaranteed clear of the player spawn (`level.start`), stations, props, and spawns.
 */
export function resolveLandmarkPlacement(level: Level): LandmarkPlacement | null {
  const focal = pickFocalTarget(level);
  const startHex = worldToHex(level.start.x, level.start.z);
  const tmp = { x: 0, z: 0 };

  const searchPass = (
    minStartDist: number,
    minStationDist: number,
    minPropDist: number,
    minSpawnDist: number,
  ): LandmarkPlacement | null => {
    let bestScore = Number.NEGATIVE_INFINITY;
    let best: LandmarkPlacement | null = null;

    for (let row = 0; row < level.h; row++) {
      for (let col = 0; col < level.w; col++) {
        if (level.tiles[cellIndex(level, col, row)] !== Tile.FLOOR) continue;
        if (col === startHex.col && row === startHex.row) continue;

        hexToWorld(col, row, tmp);
        const dStart = Math.hypot(tmp.x - level.start.x, tmp.z - level.start.z);
        if (dStart < minStartDist) continue;

        let floorNeighbors = 0;
        let wallNeighbors = 0;
        const dirs = HEX_DIRS[row & 1] as readonly (readonly [number, number])[];
        for (let d = 0; d < 6; d++) {
          const [dc, dr] = dirs[d] as readonly [number, number];
          const nc = col + dc;
          const nr = row + dr;
          if (nc < 0 || nr < 0 || nc >= level.w || nr >= level.h) {
            wallNeighbors++;
          } else if (level.tiles[cellIndex(level, nc, nr)] === Tile.FLOOR) {
            floorNeighbors++;
          } else {
            wallNeighbors++;
          }
        }

        const focalDist = Math.hypot(tmp.x - focal.x, tmp.z - focal.z);
        let score = -Math.abs(focalDist - 3.2) * 2.0;
        if (focal.room && roomContains(focal.room, col, row)) score += 6.0;
        if (wallNeighbors >= 1 && wallNeighbors <= 3) score += 3.0;
        if (floorNeighbors >= 3) score += 2.0;
        else if (floorNeighbors <= 1) score -= 4.0;

        // Only a better cell is worth the walk through all props.
        if (score <= bestScore) continue;
        if (anyCloser(tmp.x, tmp.z, minStationDist, level.stations)) continue;
        if (anyCloser(tmp.x, tmp.z, minPropDist, level.props)) continue;
        if (anyCloser(tmp.x, tmp.z, minSpawnDist, level.spawns)) continue;
        bestScore = score;
        best = { x: tmp.x, z: tmp.z, rotY: Math.atan2(focal.x - tmp.x, focal.z - tmp.z) };
      }
    }
    return best;
  };

  return searchPass(3.0, 2.2, 1.3, 1.3) ?? searchPass(2.5, 1.4, 0, 0) ?? searchPass(1.5, 0, 0, 0);
}

/**
 * Asynchronously loads the active tileset's biome landmark GLB (including secondary
 * landmark variants such as `grit_ventilation_shaft.glb` for `corroded_noir`), normalizes
 * it to its configured height in a single draw call, and positions it near the focal/anchor/exit room.
 */
export async function createLandmarkAnchor(level: Level, tileset: TilesetSpec): Promise<LandmarkAnchorPart> {
  const entry = TILESET_LANDMARKS[tileset.id];
  const resolvedGlb = resolveLandmarkGlb(level, tileset);
  if (!resolvedGlb) return { mesh: null, dispose() {} };

  const placement = resolveLandmarkPlacement(level);
  if (!placement) return { mesh: null, dispose() {} };

  let template = await loadMergedLandmarkTemplate(resolvedGlb);
  if (!template && entry?.landmarkGlb && resolvedGlb !== entry.landmarkGlb) {
    template = await loadMergedLandmarkTemplate(entry.landmarkGlb);
  }
  if (!template) return { mesh: null, dispose() {} };

  const geometry = template.geometry.clone();
  const material = template.texturedMaterial
    ? createTexturedLandmarkMaterial(tileset.id, template.texturedMaterial)
    : createLandmarkMaterial(tileset.id);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'landmark-anchor';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.position.set(placement.x, 0, placement.z);
  mesh.rotation.y = placement.rotY;
  mesh.updateMatrix();
  mesh.matrixAutoUpdate = false;

  let disposed = false;
  return {
    mesh,
    dispose() {
      if (disposed) return;
      disposed = true;
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}

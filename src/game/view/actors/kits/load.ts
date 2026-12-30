/** Reads kit files: the head of scripts/forge-figures.mjs describes the format. */

import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { loadPackedGltf } from '../../../../engine/assets';
import { type EnemyAnimStyle, HOUND_STYLE } from '../anim-table';
import type { Finish } from '../finish';
import { PIECE } from '../pieceSurface';
import { type FigureSkin, loadSkin } from '../skin/maps';
import { SKIN } from '../skin/surface';
import type { KitPart, Motion } from './motion';

export interface Kit {
  readonly id: string;
  readonly flies: boolean;
  readonly parts: readonly KitPart[];
  readonly geometries: readonly THREE.BufferGeometry[];
  /** Height of the middle and of the lowest point of an enemy that flies. */
  readonly middle: number;
  readonly lowest: number;
  /** Clip file of an enemy that does not walk on two legs. */
  readonly clips: string | null;
  readonly style: EnemyAnimStyle | null;
  /** Colour and finish lie on every piece, so the look of a zone (look.ts) does not touch them. */
  readonly pieced: boolean;
  /** Its textures, or null for a body without. */
  readonly skin: FigureSkin | null;
  /** Matched, lower-detail parts for the same body, present above the compact quality tiers. */
  readonly crowdGeometries?: readonly THREE.BufferGeometry[];
  readonly crowdSkin?: FigureSkin | null;
}

/** Bone names without dots, as the loader delivers them. */
export const plain = (bone: string) => bone.toLowerCase().replaceAll('.', '');
let loader: GLTFLoader | null = null;
const urlOf = (file: string) => `${import.meta.env.BASE_URL}assets/${file}`;
/** Loads a file below `public/assets/`. */
export const load = (file: string) => {
  loader ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return file.startsWith('characters/anim_')
    ? loadPackedGltf(loader, urlOf(file))
    : loader.loadAsync(urlOf(file));
};

/** Reads one kit. Throws when the file is missing or empty. */
export async function readKit(id: string, compact = false): Promise<Kit> {
  const { scene } = await load(`enemies/${compact ? 'crowd' : 'parts'}/${id}.glb`);
  const info = scene.userData as {
    skeleton: string | null;
    clips: string | null;
    /** One per finish. Bodies with a finish on every piece have none. */
    colors?: Record<Finish, string>;
  };
  const geometries: THREE.BufferGeometry[] = [];
  const parts: KitPart[] = [];
  const box = new THREE.Box3();
  const one = new THREE.Box3();
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const extra = mesh.userData as { bone: string; finish: Finish; local: number[]; motion?: Motion };
    let index = geometries.indexOf(mesh.geometry);
    if (index < 0) {
      index = geometries.push(mesh.geometry) - 1;
      const finish = mesh.geometry.getAttribute('_finish');
      if (finish) {
        // Every piece has its own colour and finish.
        mesh.geometry.setAttribute(PIECE.color, mesh.geometry.getAttribute('color'));
        mesh.geometry.setAttribute(PIECE.finish, finish);
        mesh.geometry.deleteAttribute('color');
        mesh.geometry.deleteAttribute('_finish');
        const skin = mesh.geometry.getAttribute('_skin');
        if (skin) mesh.geometry.setAttribute(SKIN, skin);
        mesh.geometry.deleteAttribute('_skin');
      }
      // Recover the baked cavity factor. Instance colours still belong to the zone.
      const paint = mesh.geometry.getAttribute('color');
      const base = new THREE.Color(info.colors?.[extra.finish] ?? 0xffffff);
      if (paint) {
        const shade = new Float32Array(paint.count);
        const sum = base.r + base.g + base.b;
        for (let i = 0; i < paint.count; i++)
          shade[i] = sum ? (paint.getX(i) + paint.getY(i) + paint.getZ(i)) / sum : 1;
        mesh.geometry.setAttribute('cavity', new THREE.BufferAttribute(shade, 1));
      }
    }
    for (const m of [mesh.material].flat()) m.dispose();
    const local = new THREE.Matrix4().fromArray(extra.local);
    parts.push({
      key: `kit:${id}:${index}:${extra.finish}`,
      bone: plain(extra.bone),
      lamp: extra.finish === 'optic',
      local,
      color: new THREE.Color(info.colors?.[extra.finish] ?? 0xffffff),
      motion: extra.motion
        ? { ...extra.motion, axis: new THREE.Vector3(...extra.motion.axis).normalize() }
        : null,
    });
    mesh.geometry.computeBoundingBox();
    box.union(one.copy(mesh.geometry.boundingBox as THREE.Box3).applyMatrix4(local));
  });
  if (parts.length === 0) throw new Error('no parts in the file');
  const textured = geometries.some((g) => g.hasAttribute(SKIN));
  return {
    id,
    skin: textured ? await loadSkin(id) : null,
    flies: info.skeleton === null,
    parts,
    geometries,
    middle: (box.min.y + box.max.y) / 2,
    lowest: box.min.y,
    clips: info.clips,
    pieced: !info.colors,
    style: info.clips ? HOUND_STYLE : null,
  };
}

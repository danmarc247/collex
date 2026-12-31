/** Files of the models that cannot exist: fetched when first asked for, kept while held, plus the last one let go. */
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { loadPackedGltf } from '../../../../../engine/assets';
import {
  estimateGeometryVramBytes,
  estimateTextureVramBytes,
} from '../../../../../engine/assets/memoryBudget';
import { residencyTracker } from '../../../../../engine/assets/residency';
import { forgetDrawn } from '../../../../../engine/forgetDrawn';
import { impossibleFile } from '../../../../contracts/impossibleArsenal';
import { trackEntryAsset } from '../../../entryAssets';
import { addContour } from '../../../ink/contour';
import { type Feelers, feelers } from './evade';
import type { Figure } from './holder';
import { createImpossibleMaterial } from './material';
import { type ImpossibleFacts, poseParts } from './motion';

/** Models that stay in memory though nobody holds them. */
const SPARE = 1;

interface Model {
  readonly id: string;
  readonly facts: ImpossibleFacts;
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.MeshStandardNodeMaterial;
  readonly textures: readonly THREE.Texture[];
  readonly inverses: readonly THREE.Matrix4[];
  /** Of armour, which has to stay out of the body. */
  readonly feelers?: readonly Feelers[];
  holders: number;
}

const models = new Map<string, Model | 'coming' | 'failed'>();
let loader: GLTFLoader | null = null;

/** Feelers of each moving part. Part 0 is the body in the hand. */
export function watched(geometry: THREE.BufferGeometry, inverses: readonly THREE.Matrix4[]): Feelers[] {
  const corners: THREE.Vector3[][] = inverses.map(() => []);
  const [at, part] = [geometry.getAttribute('position'), geometry.getAttribute('skinIndex')];
  for (let i = 0; i < at.count; i += 2) {
    const k = part.getX(i);
    corners[k]?.push(
      new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(inverses[k] as THREE.Matrix4),
    );
  }
  return corners.slice(1).map((c) => feelers(c));
}

async function load(id: string): Promise<void> {
  loader ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loadPackedGltf(loader, impossibleFile(id, 'glb'));
  let mesh: THREE.SkinnedMesh | undefined;
  scene.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh) mesh = o;
  });
  if (!mesh) throw new Error(`${id}: no mesh`);
  const { map, roughnessMap: finish, normalMap: relief } = mesh.material as THREE.MeshStandardMaterial;
  if (!map || !finish || !relief) throw new Error(`${id}: a map is missing`);
  (mesh.material as THREE.Material).dispose();
  for (const t of [map, finish, relief]) t.anisotropy = 4;
  const { geometry, skeleton } = mesh;
  const facts = mesh.userData as ImpossibleFacts;
  const model: Model = {
    id,
    facts,
    geometry,
    material: createImpossibleMaterial({ map, finish, relief }),
    textures: [map, finish, relief],
    inverses: skeleton.boneInverses,
    feelers: facts.kind === 'armour' ? watched(geometry, skeleton.boneInverses) : undefined,
    holders: 0,
  };
  models.set(id, model);
  let bytes = geometry.index?.array.byteLength ?? 0;
  for (const a of Object.values(geometry.attributes)) bytes += a.array.byteLength;
  residencyTracker.register({
    key: `arsenal:${id}`,
    kind: 'prop',
    scope: 'core',
    estimatedBytes: estimateGeometryVramBytes(bytes) + 3 * estimateTextureVramBytes(1024, 1024),
    dispose: () => release(model),
  });
  skeleton.dispose();
}

function release(model: Model): void {
  models.delete(model.id);
  residencyTracker.remove(`arsenal:${model.id}`);
  model.geometry.dispose();
  model.material.dispose();
  for (const t of model.textures) t.dispose();
}

function trim(spare: number): void {
  const free = [...models.values()].filter((m): m is Model => typeof m === 'object' && m.holders === 0);
  for (const m of free.slice(0, Math.max(0, free.length - spare))) release(m);
}

/** The loaded model, or null while it is on its way. A file that fails is not asked for again. */
function modelOf(id: string): Model | null {
  const known = models.get(id);
  if (typeof known === 'object') return known;
  if (!known) {
    models.set(id, 'coming');
    trackEntryAsset(
      load(id).catch((e: unknown) => {
        models.set(id, 'failed');
        console.warn(`Model ${id} did not load; the ordinary one stays.`, e);
      }),
    );
  }
  return null;
}

function assemble(model: Model): Figure {
  const { geometry, material, facts, inverses } = model;
  const root = new THREE.Group();
  root.name = `impossible_${model.id}`;
  const base = new THREE.Bone();
  const parts = facts.moves.map(() => new THREE.Bone());
  base.add(...parts);
  poseParts(parts, facts.moves, null);
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = root.name;
  mesh.receiveShadow = true;
  // It moves with the hand, and the hero is always in the picture.
  mesh.frustumCulled = false;
  root.add(base, mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton([base, ...parts], [...inverses]), new THREE.Matrix4());
  // Corners are stored as whole numbers; the first bone carries their scale.
  addContour(mesh, inverses[0]?.elements[0] ?? 1);
  model.holders++;
  return {
    root,
    parts,
    moves: facts.moves,
    feelers: model.feelers,
    pose: (time) => poseParts(parts, facts.moves, time),
    shadow(cast) {
      mesh.castShadow = cast;
    },
    dispose() {
      forgetDrawn(root);
      mesh.skeleton.dispose();
      model.holders--;
      // The last one let go stays: weapons are often compared back and forth.
      if (models.delete(model.id)) models.set(model.id, model);
      trim(SPARE);
    },
  };
}

/**
 * Gives figures to a `WeaponHolder`. `upload` brings one picture to the graphics card; there is one of them per
 * call, so that a weapon taken up in a fight costs no long frame.
 */
export function figureMaker(upload?: (texture: THREE.Texture) => void): (id: string) => Figure | null {
  const sent = new WeakSet<THREE.Texture>();
  return (id) => {
    const model = modelOf(id);
    if (!model) return null;
    const next = upload && model.textures.find((t) => !sent.has(t));
    if (next) {
      upload(next);
      sent.add(next);
      // A covered build advances the remaining uploads before its first draw.
      trackEntryAsset(Promise.resolve());
      return null;
    }
    return assemble(model);
  };
}

/** Lets go of every model nobody holds. */
export const releaseImpossible = (): void => trim(0);

/**
 * Reads a person of the Outposts (scripts/forge-people.mjs): one mesh whose corners hang on one joint each and
 * carry their own colour and finish, the joints where the body bends, and both arms as built.
 */
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { floatGeometry, loadPackedGltf } from '../../../../engine/assets';
import { PIECE } from '../pieceSurface';
import { SKIN } from '../skin/surface';

/** One arm in the space of the figure. `hand` is where the model holds it. */
export interface PersonArm {
  readonly shoulder: THREE.Vector3;
  readonly elbow: THREE.Vector3;
  readonly hand: THREE.Vector3;
}

export interface PersonJoint {
  readonly name: string;
  readonly parent: number;
  readonly at: THREE.Vector3;
}

export interface PersonFile {
  /**
   * Position, normal, colour, finish with the dye as its fourth number, joint and weight, and for a body with
   * maps its place on them (`uv`) and its materials (`SKIN`): eight, the most WebGPU binds. Belongs to the caller.
   */
  readonly geometry: THREE.BufferGeometry;
  readonly joints: readonly PersonJoint[];
  readonly arms: { readonly left: PersonArm; readonly right: PersonArm };
  readonly clips: readonly THREE.AnimationClip[];
}

/** Name in the file (three writes it in small letters), name for the shader, numbers per corner. */
const ATTRIBUTES = [
  ['color', PIECE.color, 3],
  ['_finish', PIECE.finish, 4],
] as const;

/** Only bodies with maps have these. */
const ON_MAPS = [
  ['uv', 'uv', 2],
  ['_skin', SKIN, 3],
] as const;

type Points = readonly (readonly [number, number, number])[];

function armOf(points: Points | undefined, id: string): PersonArm {
  const [shoulder, elbow, hand] = (points ?? []).map((p) => new THREE.Vector3(...p));
  if (!shoulder || !elbow || !hand) throw new Error(`${id} does not say where its arms bend`);
  return { shoulder, elbow, hand };
}

function personGeometry(source: THREE.BufferGeometry, id: string): THREE.BufferGeometry {
  // The file packs positions as whole numbers, and the scale of its node is not in the bones.
  const src = floatGeometry(source.clone());
  const out = new THREE.BufferGeometry();
  out.setIndex(src.index);
  for (const name of ['position', 'normal', 'skinIndex', 'skinWeight'])
    out.setAttribute(name, src.getAttribute(name));
  const mapped = src.hasAttribute('_skin') ? ON_MAPS : [];
  for (const [from, to, size] of [...ATTRIBUTES, ...mapped]) {
    const packed = src.getAttribute(from);
    if (!packed || packed.itemSize < size) throw new Error(`${id} has no ${from} of ${size} numbers`);
    const values = new Float32Array(packed.count * size);
    for (let i = 0; i < packed.count; i++)
      for (let k = 0; k < size; k++) values[i * size + k] = packed.getComponent(i, k);
    out.setAttribute(to, new THREE.BufferAttribute(values, size));
  }
  src.dispose();
  return out;
}

/** Frees the parts of the file. Only copies of it are drawn. */
function release(scene: THREE.Object3D): void {
  scene.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat() as THREE.Material[]) m.dispose();
  });
}

let loader: GLTFLoader | null = null;

export async function loadPerson(id: string): Promise<PersonFile> {
  loader ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene, animations } = await loadPackedGltf(
    loader,
    `${import.meta.env.BASE_URL}assets/characters/${id}.glb`,
  );
  try {
    scene.updateMatrixWorld(true);
    const meshes: THREE.SkinnedMesh[] = [];
    scene.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) meshes.push(o);
    });
    const arms: { left?: Points; right?: Points } = scene.userData.arms ?? {};
    const [mesh] = meshes;
    if (!mesh || meshes.length > 1) throw new Error(`${id} needs exactly one mesh`);
    const geometry = personGeometry(mesh.geometry, id);
    // Packed corners become metres through the matrices of the skin.
    const unpack = new THREE.Matrix4();
    const [bone] = mesh.skeleton.bones;
    const [inverse] = mesh.skeleton.boneInverses;
    if (bone && inverse) unpack.multiplyMatrices(bone.matrixWorld, inverse).multiply(mesh.bindMatrix);
    geometry.applyMatrix4(unpack);
    const { bones } = mesh.skeleton;
    return {
      geometry,
      joints: bones.map((b) => ({
        name: b.name,
        parent: bones.indexOf(b.parent as THREE.Bone),
        at: b.getWorldPosition(new THREE.Vector3()),
      })),
      arms: { left: armOf(arms.left, id), right: armOf(arms.right, id) },
      clips: animations,
    };
  } finally {
    release(scene);
  }
}

/**
 * An operator of the outposts as one skinned figure in one drawing: `aScreen` tells the material which of the
 * two pictures of the file a corner uses. The files carry weights by distance to the joints, which tear a pad between forearm and
 * spine as soon as an arm moves. Here every part of an arm, and what the hand holds, follows one joint,
 * and shoulder and elbow sit where the arm of the model really bends.
 */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { createTemplateCache, floatGeometry } from '../../../../engine/assets';
import type { OperatorTask } from './operatorMotion';
import {
  disposeGltfScene,
  type HubOperatorGlbId,
  loadStationFile,
  mapsOf,
  toNodeMaterial,
} from './stationModels';
import { createOperatorMaterial, SCREEN_PART, type StationPalette } from './stationPalette';

export const OPERATOR_TASKS: Readonly<Record<HubOperatorGlbId, OperatorTask>> = {
  op_quartermaster: 'check',
  op_optics_tech: 'patch',
  op_telemetry_archivist: 'type',
};

/** One arm in the space of the figure. `hand` is where the model holds it. */
export interface OperatorArm {
  readonly shoulder: THREE.Vector3;
  readonly elbow: THREE.Vector3;
  readonly hand: THREE.Vector3;
}

interface Joint {
  readonly name: string;
  readonly parent: number;
  readonly at: THREE.Vector3;
}

export interface OperatorTemplate {
  readonly task: OperatorTask;
  readonly geometry: THREE.BufferGeometry;
  readonly joints: readonly Joint[];
  readonly arms: { readonly left: OperatorArm; readonly right: OperatorArm };
  /** The idle loop of the file. */
  readonly idle: THREE.AnimationClip;
  /** The materials of the file, which `material()` copies. */
  readonly sources: readonly THREE.MeshStandardNodeMaterial[];
  /** A material in the colours of a Sector, or as in the file. Belongs to the caller. */
  material(palette?: StationPalette): THREE.MeshStandardNodeMaterial;
}

/** What the left and the right hand hold, by the names in the files. */
const HELD_LEFT = /^(?:clipboard_left|hover_tablet|wrist_emitter)/;
const HELD_RIGHT = /^(?:clipboard_right|probe_)/;
const LOWER_ARM = /^(?:arms_fore|arms_cuff|hands_)/;
const ARM_JOINT = /^(?:Shoulder|Arm|ForeArm)_/;

/** The centre of the points of `mesh` on one side (+1 left, -1 right), highest, lowest or all. */
function centre(mesh: THREE.Mesh, side: number, end: 'top' | 'bottom' | 'all'): THREE.Vector3 {
  const at = mesh.geometry.getAttribute('position');
  const points = Array.from({ length: at.count }, (_, i) =>
    new THREE.Vector3().fromBufferAttribute(at, i),
  ).filter((p) => Math.sign(p.x) === side);
  const ys = points.map((p) => p.y);
  const limit = end === 'top' ? Math.max(...ys) - 0.05 : Math.min(...ys) + 0.05;
  const chosen = points.filter((p) => end === 'all' || (end === 'top' ? p.y >= limit : p.y <= limit));
  return chosen.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(chosen.length);
}

/** Which joint moves the whole part, or -1 for a part that keeps the weights of the file. */
function rigidJoint(part: string, x: number, index: (name: string) => number): number {
  if (HELD_LEFT.test(part)) return index('ForeArm_L');
  if (HELD_RIGHT.test(part)) return index('ForeArm_R');
  const side = x > 0 ? 'L' : 'R';
  if (LOWER_ARM.test(part)) return index(`ForeArm_${side}`);
  return part === 'arms_upper' ? index(`Arm_${side}`) : -1;
}

/** Position, normal, uv and corrected weights of one part. */
function skinnedPart(mesh: THREE.SkinnedMesh, index: (name: string) => number): THREE.BufferGeometry {
  const src = floatGeometry(mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone());
  try {
    const at = src.getAttribute('position');
    const joint = src.getAttribute('skinIndex');
    const weight = src.getAttribute('skinWeight');
    const joints = new Uint16Array(at.count * 4);
    const weights = new Float32Array(at.count * 4);
    for (let i = 0; i < at.count; i++) {
      const one = rigidJoint(mesh.name, at.getX(i), index);
      if (one >= 0) {
        joints[i * 4] = one;
        weights[i * 4] = 1;
        continue;
      }
      for (let k = 0; k < 4; k++) {
        const name = mesh.skeleton.bones[joint.getComponent(i, k)]?.name ?? '';
        // Coat and chest never hang on an arm.
        joints[i * 4 + k] = index(ARM_JOINT.test(name) ? 'Chest' : name);
        weights[i * 4 + k] = weight.getComponent(i, k);
      }
    }
    const out = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'uv']) out.setAttribute(name, src.getAttribute(name));
    out.setAttribute('skinIndex', new THREE.BufferAttribute(joints, 4));
    out.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
    return out;
  } finally {
    src.dispose();
  }
}

function buildTemplate(
  id: HubOperatorGlbId,
  scene: THREE.Group,
  clips: readonly THREE.AnimationClip[],
): OperatorTemplate {
  const keptTextures = new Set<THREE.Texture>();
  const parts: THREE.BufferGeometry[] = [];
  try {
    scene.updateMatrixWorld(true);
    const meshes: THREE.SkinnedMesh[] = [];
    scene.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) meshes.push(o);
    });
    const part = (name: string): THREE.SkinnedMesh => {
      const mesh = meshes.find((m) => m.name === name);
      if (!mesh) throw new Error(`${id} has no ${name}`);
      return mesh;
    };
    const bones = part('arms_upper').skeleton.bones;
    const index = (name: string): number => bones.findIndex((b) => b.name === name);
    const arm = (side: number): OperatorArm => ({
      shoulder: centre(part('arms_upper'), side, 'top'),
      elbow: centre(part('arms_upper'), side, 'bottom'),
      hand: centre(part('hands_mono'), side, 'all'),
    });
    const arms = { left: arm(1), right: arm(-1) };
    const moved: Readonly<Record<string, THREE.Vector3>> = {
      Arm_L: arms.left.shoulder,
      ForeArm_L: arms.left.elbow,
      Arm_R: arms.right.shoulder,
      ForeArm_R: arms.right.elbow,
    };
    const joints = bones.map((b) => ({
      name: b.name,
      parent: bones.indexOf(b.parent as THREE.Bone),
      at: moved[b.name] ?? b.getWorldPosition(new THREE.Vector3()),
    }));
    const idle = clips.find((c) => c.name === 'Idle');
    if (!idle) throw new Error(`${id} has no idle loop`);

    const materialOf = (lit: boolean): THREE.MeshStandardNodeMaterial => {
      const found = meshes.find(
        (m) => Boolean((m.material as THREE.MeshStandardMaterial).emissiveMap) === lit,
      );
      if (!found) throw new Error(`${id} lacks a material`);
      return toNodeMaterial(found.material as THREE.Material, id);
    };
    const [cloth, screens] = [materialOf(false), materialOf(true)];
    for (const map of [...mapsOf(cloth), ...mapsOf(screens)]) if (map) keptTextures.add(map);
    for (const mesh of meshes) {
      const geo = skinnedPart(mesh, index);
      const lit = (mesh.material as THREE.MeshStandardMaterial).emissiveMap ? 1 : 0;
      const count = geo.getAttribute('position').count;
      geo.setAttribute(SCREEN_PART, new THREE.BufferAttribute(new Float32Array(count).fill(lit), 1));
      parts.push(geo);
    }
    const geometry = mergeGeometries(parts, false);
    return {
      task: OPERATOR_TASKS[id],
      geometry,
      joints,
      arms,
      idle,
      sources: [cloth, screens],
      material: (palette) => createOperatorMaterial(cloth, screens, palette),
    };
  } finally {
    for (const p of parts) p.dispose();
    disposeGltfScene(scene, keptTextures);
  }
}

/** Loads and caches an operator. null when the file is missing or broken. */
export const loadHubOperatorTemplate = createTemplateCache<HubOperatorGlbId, OperatorTemplate>(
  'operator',
  (id) =>
    loadStationFile(`assets/characters/${id}.glb`).then((gltf) =>
      buildTemplate(id, gltf.scene, gltf.animations),
    ),
  ({ geometry, sources }) => ({ geometry, textures: sources.flatMap(mapsOf), materials: sources }),
);

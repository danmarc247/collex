/** The lean figures with their real clips, read from disk. Their pictures are left out: Node cannot decode them. */
import { readFile } from 'node:fs/promises';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type * as THREE from 'three/webgpu';
import { CharacterRig } from '../../../src/game/view/actors/character';
import { leanCharacter } from '../../../src/game/view/actors/leanRig';
import { prepareRig, type RigTemplate } from '../../../src/game/view/actors/rig';

type Role = 'standin' | 'runner' | 'enforcer' | 'heretic';

/** The same file without materials and images. */
function bare(file: Buffer): ArrayBuffer {
  const size = file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, 20 + size).toString());
  for (const key of ['images', 'textures', 'materials', 'samplers']) delete json[key];
  for (const mesh of json.meshes ?? []) for (const part of mesh.primitives) delete part.material;
  const text = Buffer.from(JSON.stringify(json));
  const padded = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const head = Buffer.from(file.subarray(0, 20));
  const out = Buffer.concat([head, padded, file.subarray(20 + size)]);
  out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(padded.length, 12);
  return new Uint8Array(out).buffer;
}

const read = async (name: string): Promise<GLTF> =>
  new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(bare(await readFile(`public/assets/characters/${name}.glb`)), '');

let clips: Promise<THREE.AnimationClip[]> | null = null;
const lean = new Map<Role, Promise<RigTemplate>>();

/** A figure of its own; model and clips are shared between calls. */
export async function leanRig(role: Role): Promise<CharacterRig> {
  let merged = lean.get(role);
  if (!merged) {
    clips ??= read('anim_medium').then((g) => g.animations);
    merged = Promise.all([read('rig_medium'), clips]).then(([{ scene }, animations]) =>
      leanCharacter(prepareRig({ scene, clips: animations, height: 2.17 } as never, role, true)),
    );
    lean.set(role, merged);
  }
  return new CharacterRig(await merged);
}

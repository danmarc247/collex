/**
 * CPU-side baker for GPU Vertex Animation Textures (VAT).
 * Samples skinned-mesh vertex displacements (delta from bind pose) for core locomotion and combat
 * clips into a `THREE.DataTexture` (`RGBAFormat`, `FloatType` or `HalfFloatType`, `NearestFilter`).
 */
import * as THREE from 'three/webgpu';

/** Core locomotion and combat clip names prioritized when baking large clip libraries. */
export const DEFAULT_VAT_CLIPS = [
  'Idle',
  'Unarmed_Idle',
  'Idle_Combat',
  '2H_Melee_Idle',
  'Walk',
  'Walking_A',
  'Running_A',
  'Hit_A',
  'Hit_B',
  'Death_A',
  'Death_B',
] as const;

const DEFAULT_FPS = 24;
const DEFAULT_MAX_TEX_WIDTH = 4096;
const LARGE_CLIP_SET_THRESHOLD = 12;

export interface VatClipRange {
  readonly name: string;
  readonly startFrame: number;
  readonly frameCount: number;
  readonly duration: number;
  readonly fps: number;
  readonly loop: boolean;
}

export interface VatAnimationData {
  readonly texture: THREE.DataTexture;
  readonly frameCount: number;
  readonly vertexCount: number;
  readonly width: number;
  readonly height: number;
  readonly rowsPerFrame: number;
  readonly clipRanges: Readonly<Record<string, VatClipRange>>;
  readonly fps: number;
  readonly halfFloat: boolean;
  readonly disposed: boolean;
  dispose(): void;
}

export interface BakeVatOptions {
  /** Sample rate in frames per second (default 24). */
  readonly fps?: number;
  /** Explicit clip names to bake; if omitted, core clips are chosen for large libraries. */
  readonly clipNames?: readonly string[];
  /** Maximum texture width before wrapping vertices across multiple rows per frame (default 4096). */
  readonly maxTextureWidth?: number;
  /** Store deltas as `HalfFloatType` (`Uint16Array`) instead of `FloatType` (`Float32Array`). */
  readonly halfFloat?: boolean;
}

const _bindPos = new THREE.Vector3();
const _posedPos = new THREE.Vector3();
const _invRoot = new THREE.Matrix4();
const _identity = new THREE.Matrix4();

function selectClipsToBake(
  clips: readonly THREE.AnimationClip[],
  clipNames?: readonly string[],
): THREE.AnimationClip[] {
  if (clips.length === 0) return [];
  if (clipNames && clipNames.length > 0) {
    const wanted = new Set(clipNames);
    const matched = clips.filter((c) => wanted.has(c.name));
    if (matched.length > 0) return matched;
  }
  if (clips.length > LARGE_CLIP_SET_THRESHOLD) {
    const core = new Set<string>(DEFAULT_VAT_CLIPS);
    const matched = clips.filter((c) => core.has(c.name));
    if (matched.length > 0) return matched;
  }
  return [...clips];
}

function findAnimationRoot(skinnedMesh: THREE.SkinnedMesh): THREE.Object3D {
  const firstBone = skinnedMesh.skeleton?.bones[0];
  if (!firstBone) return skinnedMesh.parent ?? skinnedMesh;
  const ancestors = new Set<THREE.Object3D>();
  let cur: THREE.Object3D | null = skinnedMesh;
  while (cur) {
    ancestors.add(cur);
    cur = cur.parent;
  }
  let boneCur: THREE.Object3D | null = firstBone;
  while (boneCur) {
    if (ancestors.has(boneCur)) return boneCur;
    boneCur = boneCur.parent;
  }
  return skinnedMesh.parent ?? skinnedMesh;
}

interface SavedBonePose {
  readonly bone: THREE.Bone;
  readonly pos: THREE.Vector3;
  readonly quat: THREE.Quaternion;
  readonly scl: THREE.Vector3;
}

/**
 * Bakes sampled skinned vertex displacements (delta from bind pose) for the selected animation
 * clips into a GPU-friendly `THREE.DataTexture`.
 */
export function bakeVertexAnimationTexture(
  skinnedMesh: THREE.SkinnedMesh,
  clips: readonly THREE.AnimationClip[],
  opts?: BakeVatOptions,
): VatAnimationData {
  const posAttr = skinnedMesh.geometry?.getAttribute('position');
  if (!posAttr || posAttr.count <= 0) {
    throw new Error('bakeVertexAnimationTexture: skinnedMesh geometry has no position attribute');
  }
  if (!skinnedMesh.skeleton || skinnedMesh.skeleton.bones.length === 0) {
    throw new Error('bakeVertexAnimationTexture: skinnedMesh has no skeleton');
  }

  const fps = Math.max(1, opts?.fps ?? DEFAULT_FPS);
  const maxTexWidth = Math.max(1, opts?.maxTextureWidth ?? DEFAULT_MAX_TEX_WIDTH);
  const halfFloat = opts?.halfFloat ?? false;
  const vertexCount = posAttr.count;
  const selected = selectClipsToBake(clips, opts?.clipNames);

  const clipRanges: Record<string, VatClipRange> = {};
  let totalFrames = 0;

  if (selected.length === 0) {
    clipRanges.Idle = {
      name: 'Idle',
      startFrame: 0,
      frameCount: 1,
      duration: 0,
      fps,
      loop: true,
    };
    totalFrames = 1;
  } else {
    for (const clip of selected) {
      const duration = Math.max(0, clip.duration);
      const frames = duration > 0 ? Math.max(2, Math.ceil(duration * fps) + 1) : 1;
      clipRanges[clip.name] = {
        name: clip.name,
        startFrame: totalFrames,
        frameCount: frames,
        duration,
        fps,
        loop: !clip.name.toLowerCase().includes('death'),
      };
      totalFrames += frames;
    }
  }

  const width = Math.min(vertexCount, maxTexWidth);
  const rowsPerFrame = Math.ceil(vertexCount / width);
  const height = Math.max(1, totalFrames * rowsPerFrame);
  const texelCount = width * height;
  const rawFloat = new Float32Array(texelCount * 4);

  for (let i = 0; i < texelCount; i++) {
    rawFloat[i * 4 + 3] = 1;
  }

  const savedBones: SavedBonePose[] = skinnedMesh.skeleton.bones.map((bone) => ({
    bone,
    pos: bone.position.clone(),
    quat: bone.quaternion.clone(),
    scl: bone.scale.clone(),
  }));

  const animRoot = findAnimationRoot(skinnedMesh);
  const mixer = new THREE.AnimationMixer(animRoot);

  animRoot.updateMatrixWorld(true);
  const hasRootOffset = !animRoot.matrixWorld.equals(_identity);
  if (hasRootOffset) {
    _invRoot.copy(animRoot.matrixWorld).invert();
  }

  try {
    for (const clip of selected) {
      const range = clipRanges[clip.name];
      if (!range) continue;
      const action = mixer.clipAction(clip);
      action.reset();
      action.enabled = true;
      action.setLoop(THREE.LoopRepeat, Number.POSITIVE_INFINITY);
      action.setEffectiveWeight(1);
      action.play();

      for (let f = 0; f < range.frameCount; f++) {
        const t = range.frameCount > 1 ? (f / (range.frameCount - 1)) * range.duration : 0;
        mixer.setTime(t);
        animRoot.updateMatrixWorld(true);
        skinnedMesh.skeleton.update();

        const frameRowBase = (range.startFrame + f) * rowsPerFrame;
        for (let v = 0; v < vertexCount; v++) {
          _bindPos.fromBufferAttribute(posAttr, v);
          _posedPos.copy(_bindPos);
          skinnedMesh.applyBoneTransform(v, _posedPos);
          if (hasRootOffset) {
            _posedPos.applyMatrix4(_invRoot);
          }

          const row = frameRowBase + Math.floor(v / width);
          const col = v % width;
          const o = (row * width + col) * 4;
          rawFloat[o] = _posedPos.x - _bindPos.x;
          rawFloat[o + 1] = _posedPos.y - _bindPos.y;
          rawFloat[o + 2] = _posedPos.z - _bindPos.z;
          rawFloat[o + 3] = 1;
        }
      }

      action.stop();
      mixer.uncacheClip(clip);
    }
  } finally {
    mixer.stopAllAction();
    mixer.uncacheRoot(animRoot);
    for (const s of savedBones) {
      s.bone.position.copy(s.pos);
      s.bone.quaternion.copy(s.quat);
      s.bone.scale.copy(s.scl);
    }
    animRoot.updateMatrixWorld(true);
    skinnedMesh.skeleton.update();
  }

  let texData: Float32Array | Uint16Array = rawFloat;
  let texType: THREE.TextureDataType = THREE.FloatType;
  if (halfFloat) {
    const half = new Uint16Array(rawFloat.length);
    for (let i = 0; i < rawFloat.length; i++) {
      half[i] = THREE.DataUtils.toHalfFloat(rawFloat[i] as number);
    }
    texData = half;
    texType = THREE.HalfFloatType;
  }

  const vatTexture = new THREE.DataTexture(texData, width, height, THREE.RGBAFormat, texType);
  vatTexture.minFilter = THREE.NearestFilter;
  vatTexture.magFilter = THREE.NearestFilter;
  vatTexture.wrapS = THREE.ClampToEdgeWrapping;
  vatTexture.wrapT = THREE.ClampToEdgeWrapping;
  vatTexture.generateMipmaps = false;
  vatTexture.flipY = false;
  vatTexture.needsUpdate = true;

  let isDisposed = false;
  return {
    texture: vatTexture,
    frameCount: totalFrames,
    vertexCount,
    width,
    height,
    rowsPerFrame,
    clipRanges,
    fps,
    halfFloat,
    get disposed() {
      return isDisposed;
    },
    dispose() {
      if (isDisposed) return;
      isDisposed = true;
      vatTexture.dispose();
    },
  };
}

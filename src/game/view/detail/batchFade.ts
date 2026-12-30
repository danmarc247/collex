/** The crossfade state of every instance of a `BatchedMesh`, in a small texture that its material reads. */
import { batchIndirectIndex, int, ivec2, textureLoad } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { crossfadeMask } from './crossfade';

const WIDE = 64;

export class BatchFade {
  private readonly texture: THREE.DataTexture;
  private readonly states: Float32Array;

  constructor(instances: number) {
    const high = Math.max(1, Math.ceil(instances / WIDE));
    this.states = new Float32Array(WIDE * high).fill(1);
    this.texture = new THREE.DataTexture(this.states, WIDE, high, THREE.RedFormat, THREE.FloatType);
    this.texture.needsUpdate = true;
  }

  /** The same material for the instances of this batch: it draws only the pixels their states leave them. */
  material(source: THREE.NodeMaterial): THREE.NodeMaterial {
    const own = source.clone();
    own.name = source.name;
    const id = int(batchIndirectIndex);
    const at = ivec2(id.mod(WIDE), id.div(WIDE));
    own.maskNode = crossfadeMask(textureLoad(this.texture, at).x as unknown as THREE.Node<'float'>);
    return own;
  }

  get(instance: number): number {
    return this.states[instance] ?? 1;
  }

  /** Uploads only when a value changes. */
  set(instance: number, state: number): void {
    if (this.states[instance] === state) return;
    this.states[instance] = state;
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}

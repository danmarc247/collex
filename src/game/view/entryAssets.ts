/** Resources requested by synchronous material constructors and the first actor update. */
import * as THREE from 'three/webgpu';

const pending = new Set<Promise<void>>();

/** Callers resolve after loading the resource or installing their normal fallback. */
export function trackEntryAsset(task: Promise<void>): void {
  pending.add(task);
  const release = () => pending.delete(task);
  void task.then(release, release);
}

/** Materials need the texture handle now. The level waits for its image before compiling. */
export function entryTexture(url: string): THREE.Texture {
  let done!: () => void;
  const loaded = new Promise<void>((resolve) => {
    done = resolve;
  });
  const texture = new THREE.TextureLoader().load(url, done, undefined, done);
  trackEntryAsset(loaded);
  return texture;
}

/** Attaching a model can request another map, or upload one more of its textures. */
export async function finishEntryAssets(refresh: () => void): Promise<boolean> {
  const changed = pending.size > 0;
  while (pending.size) {
    await Promise.all(pending);
    refresh();
  }
  return changed;
}

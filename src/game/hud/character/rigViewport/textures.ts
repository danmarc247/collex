/** The pictures the materials of a scene read. Uploading them one by one keeps each step within a frame. */

import * as THREE from 'three/webgpu';

export function texturesOf(scene: THREE.Object3D): THREE.Texture[] {
  const found = new Set<THREE.Texture>();
  const seen = new Set<THREE.Node>();
  scene.traverseVisible((object) => {
    const { material } = object as THREE.Mesh;
    for (const one of material ? [material].flat() : []) {
      for (const node of Object.values(one)) {
        if (!(node instanceof THREE.Node)) continue;
        node.traverse((child) => {
          const { value } = child as { value?: unknown };
          if (value instanceof THREE.Texture && value.image) found.add(value);
        }, seen);
      }
    }
  });
  return [...found];
}

/** Unpacks a picture beside the frame. Without this the upload would do it, in the middle of one. */
export async function unpacked({ image }: THREE.Texture): Promise<void> {
  if (typeof HTMLImageElement !== 'undefined' && image instanceof HTMLImageElement)
    await image.decode().catch(() => {});
}

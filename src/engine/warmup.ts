/**
 * Shader warm-up: compiles what a scene can show, not only what it shows right now. Effects wait
 * hidden in the scene until combat needs them; without this each one compiles, and stalls the
 * game, the first time it appears.
 */
import type * as THREE from 'three/webgpu';

/** userData key of an object that is never drawn, so its shaders need no warm-up. */
export const NEVER_DRAWN = 'neverDrawn';

/**
 * Makes every drawable object in the scene visible to the compiler. Returns a function that puts
 * everything back. Lights keep their state: a different set of lights is a different shader.
 */
export function revealForWarmup(scene: THREE.Object3D): () => void {
  const undo: (() => void)[] = [];
  const visit = (o: THREE.Object3D): void => {
    if ((o as THREE.Light).isLight || o.userData[NEVER_DRAWN] === true) return;
    const { visible, frustumCulled } = o;
    const mesh = o as THREE.InstancedMesh;
    const count = mesh.isInstancedMesh ? mesh.count : -1;
    if (!visible || frustumCulled || count === 0) {
      undo.push(() => {
        o.visible = visible;
        o.frustumCulled = frustumCulled;
        if (count === 0) mesh.count = 0;
      });
      o.visible = true;
      o.frustumCulled = false;
      if (count === 0) mesh.count = 1;
    }
    for (const c of o.children) visit(c);
  };
  visit(scene);
  return () => {
    for (const f of undo) f();
  };
}

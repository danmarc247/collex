/** Keeps the finished first place out of sight while the title is shown, so the start walks right into it. */
import type * as THREE from 'three/webgpu';

interface Part {
  dispose(): void;
}

type Surroundings = Pick<THREE.Scene, 'background' | 'fog' | 'environment' | 'environmentIntensity'>;

const surroundingsOf = (s: THREE.Scene): Surroundings => ({
  background: s.background,
  fog: s.fog,
  environment: s.environment,
  environmentIntensity: s.environmentIntensity,
});

export interface SceneShelf<P extends Part> {
  /** Call before the views are made: what the scene holds now stays in it. */
  mark(): void;
  /** Takes everything that came since `mark` out of the scene. */
  put(level: object, views: P[]): void;
  /** Back into the scene. Null when the simulation stands in another level now: those views are disposed. */
  take(level: object): P[] | null;
}

/** `level` only tells one place from another. */
export function createSceneShelf<P extends Part>(scene: THREE.Scene): SceneShelf<P> {
  let before = new Set<THREE.Object3D>();
  let bare = surroundingsOf(scene);
  let held: { level: object; views: P[]; objects: THREE.Object3D[]; around: Surroundings } | null = null;
  return {
    mark() {
      before = new Set(scene.children);
      bare = surroundingsOf(scene);
    },
    put(level, views) {
      const objects = scene.children.filter((o) => !before.has(o));
      held = { level, views, objects, around: surroundingsOf(scene) };
      scene.remove(...objects);
      Object.assign(scene, bare);
      before.clear();
    },
    take(level) {
      if (!held) return null;
      const { views, objects, around, level: kept } = held;
      held = null;
      // Also before disposal: the views take their own things out of the scene and reset it.
      scene.add(...objects);
      Object.assign(scene, around);
      if (kept === level) return views;
      for (const view of views) view.dispose();
      return null;
    },
  };
}

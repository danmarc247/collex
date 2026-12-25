/**
 * Boot-safe GPU and view resource disposal bag.
 *
 * Collects geometries (with duck-typed BVH bounds-tree teardown), materials, textures,
 * render targets, instanced meshes, instanced-mesh subtrees, generic disposables, and
 * teardown callbacks without pulling optional physics/BVH packages into the boot chunk.
 */
import * as THREE from 'three/webgpu';

export interface Disposable {
  dispose(): void;
}

type BvhBufferGeometry = THREE.BufferGeometry & { disposeBoundsTree?: () => void };

export interface DisposalBag extends Disposable {
  /** Number of unique tracked resources, instance roots, and teardown callbacks pending disposal. */
  readonly size: number;
  /** Whether `dispose()` has run since the last resource or callback was added. */
  readonly disposed: boolean;
  /** Tracks a geometry; invokes `disposeBoundsTree?.()` before `dispose()`. */
  geometry<T extends THREE.BufferGeometry>(g: T): T;
  /** Explicit alias for `geometry()` ensuring `disposeBoundsTree?.()` runs before `dispose()`. */
  bvh<T extends THREE.BufferGeometry>(g: T): T;
  /** Tracks one material or a readonly list of materials (matches `Mesh.material`). */
  material<T extends THREE.Material>(m: T): T;
  material<T extends THREE.Material>(ms: readonly T[]): readonly T[];
  material<T extends THREE.Material>(m: T | readonly T[]): T | readonly T[];
  /** Tracks every material in `ms` and returns `ms`. */
  materials<T extends THREE.Material>(ms: readonly T[]): readonly T[];
  /** Tracks a texture and returns it. */
  texture<T extends THREE.Texture>(t: T): T;
  /** Tracks a render target and returns it. */
  renderTarget<T extends THREE.RenderTarget>(rt: T): T;
  /** Tracks an `InstancedMesh` (frees instance buffers only; geometry/material stay independent). */
  instanced<T extends THREE.InstancedMesh>(mesh: T): T;
  /** Traverses `root` during `dispose()` and frees every `InstancedMesh` in its subtree. */
  instancesUnder(root: THREE.Object3D): void;
  /** Tracks any `{ dispose(): void }` resource (including nested `DisposalBag`s) and returns it. */
  track<T extends Disposable>(resource: T): T;
  /** Registers a custom teardown callback invoked after tracked resources are disposed. */
  onDispose(fn: () => void): void;
  /** Disposes every tracked resource once, runs callbacks, and clears internal collections. */
  dispose(): void;
}

function disposeGeometry(geo: THREE.BufferGeometry): void {
  (geo as BvhBufferGeometry).disposeBoundsTree?.();
  geo.dispose();
}

function isMaterialList<T extends THREE.Material>(value: T | readonly T[]): value is readonly T[] {
  return Array.isArray(value);
}

function drain<T>(set: Set<T>): T[] {
  const items = [...set];
  set.clear();
  return items;
}

/** Creates an idempotent, closure-bound `DisposalBag` safe for unbound method destructuring. */
export function createDisposalBag(): DisposalBag {
  const geometries = new Set<THREE.BufferGeometry>();
  const materialsSet = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const renderTargets = new Set<THREE.RenderTarget>();
  const instancedMeshes = new Set<THREE.InstancedMesh>();
  const instanceRoots = new Set<THREE.Object3D>();
  const disposables = new Set<Disposable>();
  const callbacks = new Set<() => void>();
  let isDisposed = false;

  const isTypedTracked = (resource: Disposable): boolean =>
    geometries.has(resource as THREE.BufferGeometry) ||
    materialsSet.has(resource as THREE.Material) ||
    textures.has(resource as THREE.Texture) ||
    renderTargets.has(resource as THREE.RenderTarget) ||
    instancedMeshes.has(resource as THREE.InstancedMesh);

  const count = (): number =>
    geometries.size +
    materialsSet.size +
    textures.size +
    renderTargets.size +
    instancedMeshes.size +
    instanceRoots.size +
    disposables.size +
    callbacks.size;

  const addTyped = <Base extends Disposable, T extends Base>(bucket: Set<Base>, item: T): T => {
    disposables.delete(item);
    bucket.add(item);
    isDisposed = false;
    return item;
  };

  const geometry = <T extends THREE.BufferGeometry>(g: T): T => addTyped(geometries, g);
  const bvh = <T extends THREE.BufferGeometry>(g: T): T => geometry(g);

  const materials = <T extends THREE.Material>(ms: readonly T[]): readonly T[] => {
    for (const m of ms) addTyped(materialsSet, m);
    return ms;
  };

  function material<T extends THREE.Material>(m: T): T;
  function material<T extends THREE.Material>(ms: readonly T[]): readonly T[];
  function material<T extends THREE.Material>(m: T | readonly T[]): T | readonly T[];
  function material<T extends THREE.Material>(m: T | readonly T[]): T | readonly T[] {
    return isMaterialList(m) ? materials(m) : addTyped(materialsSet, m);
  }

  const texture = <T extends THREE.Texture>(t: T): T => addTyped(textures, t);
  const renderTarget = <T extends THREE.RenderTarget>(rt: T): T => addTyped(renderTargets, rt);
  const instanced = <T extends THREE.InstancedMesh>(mesh: T): T => addTyped(instancedMeshes, mesh);

  const instancesUnder = (root: THREE.Object3D): void => {
    instanceRoots.add(root);
    isDisposed = false;
  };

  const track = <T extends Disposable>(resource: T): T => {
    if (!isTypedTracked(resource)) disposables.add(resource);
    isDisposed = false;
    return resource;
  };

  const onDispose = (fn: () => void): void => {
    callbacks.add(fn);
    isDisposed = false;
  };

  const dispose = (): void => {
    isDisposed = true;
    if (count() === 0) return;

    // Snapshot and clear before invoking .dispose() or callbacks for re-entrancy safety.
    const rootsToScan = drain(instanceRoots);
    const instancedToDispose = new Set(drain(instancedMeshes));
    const geosToDispose = drain(geometries);
    const matsToDispose = drain(materialsSet);
    const texsToDispose = drain(textures);
    const rtsToDispose = drain(renderTargets);
    const othersToDispose = drain(disposables);
    const cbsToRun = drain(callbacks);

    for (const root of rootsToScan) {
      root.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh) instancedToDispose.add(obj);
      });
    }

    const seen = new Set<object>();
    const once = <T extends object>(item: T, run: (value: T) => void): void => {
      if (seen.has(item)) return;
      seen.add(item);
      run(item);
    };

    for (const mesh of instancedToDispose) once(mesh, (m) => m.dispose());
    for (const geo of geosToDispose) once(geo, disposeGeometry);
    for (const mat of matsToDispose) once(mat, (m) => m.dispose());
    for (const tex of texsToDispose) once(tex, (t) => t.dispose());
    for (const rt of rtsToDispose) once(rt, (r) => r.dispose());
    for (const res of othersToDispose) once(res, (r) => r.dispose());
    for (const fn of cbsToRun) fn();
  };

  return {
    get size() {
      return count();
    },
    get disposed() {
      return isDisposed;
    },
    geometry,
    bvh,
    material,
    materials,
    texture,
    renderTarget,
    instanced,
    instancesUnder,
    track,
    onDispose,
    dispose,
  };
}

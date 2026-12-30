/**
 * The metal parts of a Sector in two draw calls: small parts that come in crowds (plates, shards,
 * arrow heads) and large ones that come alone (emitters, wall columns). In one batch every shard
 * would run the vertices of every emitter through the vertex shader; fifty enemies would cost more
 * triangles than the zone itself.
 */
import * as THREE from 'three/webgpu';
import { PartBatch, type PartPlacement } from './partBatch';

/** Triangles from which a part counts as large. */
export const LARGE_PART = 160;

export class HardwareBatch<P extends string> {
  readonly group = new THREE.Group();
  readonly small: PartBatch<P>;
  readonly large: PartBatch<P>;

  constructor(
    name: string,
    parts: Readonly<Record<P, THREE.BufferGeometry>>,
    material: THREE.Material,
    capacity: { readonly small: number; readonly large: number; readonly largeAt?: number | undefined },
  ) {
    this.group.name = name;
    const all = Object.entries(parts) as [P, THREE.BufferGeometry][];
    const size = (g: THREE.BufferGeometry) => g.getAttribute('position').count / 3;
    const pick = (large: boolean) =>
      Object.fromEntries(
        all.filter(([, g]) => size(g) >= (capacity.largeAt ?? LARGE_PART) === large),
      ) as Record<P, THREE.BufferGeometry>;
    this.small = new PartBatch(`${name}_small`, pick(false), material, capacity.small);
    this.large = new PartBatch(`${name}_large`, pick(true), material, capacity.large);
    this.group.add(this.small.mesh, this.large.mesh);
  }

  get batches(): readonly PartBatch<P>[] {
    return [this.small, this.large];
  }
  /** True while anything is shown. */
  get visible(): boolean {
    return this.small.mesh.visible || this.large.mesh.visible;
  }

  begin(): void {
    this.small.begin();
    this.large.begin();
  }
  put(part: P, o: PartPlacement): void {
    (this.large.has(part) ? this.large : this.small).put(part, o);
  }
  countOf(part: P): number {
    return this.small.countOf(part) + this.large.countOf(part);
  }
  end(): void {
    this.small.end();
    this.large.end();
  }
  dispose(): void {
    this.small.dispose();
    this.large.dispose();
    this.group.removeFromParent();
  }
}

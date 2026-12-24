/**
 * Room for instances, rounded up to a power of two. three writes the size of the matrix buffer into the
 * shader, so each count of lamps or crates was a program of its own; now places share a few sizes. Set
 * `mesh.count` to the real number afterwards. Beyond 1024 the matrices are vertex data and no size counts.
 */
export function instanceCapacity(count: number): number {
  if (count > 1024) return count;
  return Math.max(16, 2 ** Math.ceil(Math.log2(Math.max(1, count))));
}

import type * as THREE from 'three/webgpu';

/** Reduce a crowd part enough that drawing it beside its full counterpart stays within the 10% budget. */
export async function simplifyCrowdGeometry(
  full: THREE.BufferGeometry,
  crowd: THREE.BufferGeometry,
): Promise<void> {
  const { MeshoptSimplifier } = await import('three/addons/libs/meshopt_simplifier.module.js');
  await MeshoptSimplifier.ready;
  const fullTriangles = Math.floor((full.index?.count ?? full.getAttribute('position').count) / 3);
  const index = crowd.index;
  if (!index) throw new Error('crowd body geometry must be indexed');
  const targetTriangles = Math.max(1, Math.floor(fullTriangles * 0.075));
  if (index.count / 3 <= targetTriangles) return;

  const position = crowd.getAttribute('position');
  const normal = crowd.getAttribute('normal');
  if (!normal) throw new Error('crowd body geometry has no normals');
  const positions = new Float32Array(position.count * 3);
  const attributes = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    positions.set([position.getX(i), position.getY(i), position.getZ(i)], i * 3);
    attributes.set([normal.getX(i), normal.getY(i), normal.getZ(i)], i * 3);
  }
  const [indices] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(index.array),
    positions,
    3,
    attributes,
    3,
    [0.2, 0.2, 0.2],
    null,
    targetTriangles * 3,
    0.35,
    ['Permissive', 'Prune'],
  );
  crowd.setIndex(Array.from(indices));
}

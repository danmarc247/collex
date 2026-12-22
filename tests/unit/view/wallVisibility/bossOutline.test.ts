import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { mergeBossOutline } from '../../../../src/game/view/wallVisibility/bossOutline';

function part(bone: THREE.Bone) {
  const geometry = new THREE.BoxGeometry();
  const vertices = geometry.getAttribute('position').count;
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(vertices * 4), 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(vertices * 4), 4));
  const mesh = new THREE.SkinnedMesh(geometry);
  mesh.bind(new THREE.Skeleton([bone]));
  return mesh;
}

test('the boss silhouette keeps both skinned surfaces even with mixed UV layouts', () => {
  const bone = new THREE.Bone();
  const a = part(bone);
  const b = part(bone);
  b.geometry.deleteAttribute('uv');
  const merged = mergeBossOutline([a, b]);
  expect(merged?.index?.count).toBe(72);
  for (const name of ['position', 'normal', 'skinIndex', 'skinWeight']) {
    expect(merged?.getAttribute(name).count).toBe(48);
  }
  expect(a.geometry.hasAttribute('uv')).toBe(true);
  expect(merged?.hasAttribute('uv')).toBe(false);
  merged?.dispose();
});

test('different bones, transforms or rigid parts retain independent silhouettes', () => {
  const bone = new THREE.Bone();
  const a = part(bone);
  const b = part(bone);
  expect(mergeBossOutline([a, part(new THREE.Bone())])).toBeNull();
  b.position.x = 2;
  b.updateMatrix();
  expect(mergeBossOutline([a, b])).toBeNull();
  expect(mergeBossOutline([a, new THREE.Mesh()])).toBeNull();
});

import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { createTitleSculpture } from '../../../src/game/view/titleSculpture';

test('the title allocates its lattice only when shown and shares moving vertices with the stay wires', () => {
  const scene = new THREE.Scene();
  const title = createTitleSculpture(scene);
  expect(title.group.children).toHaveLength(0);
  title.setVisible(true);
  const web = title.group.children[0];
  if (!(web instanceof THREE.LineSegments)) throw new Error('missing web');
  expect(title.group.children).toHaveLength(1);
  const g = web.geometry;
  const edges = g.getIndex();
  if (!edges) throw new Error('detached segments');
  const points = g.getAttribute('position');
  const links = new Set<string>();
  const degree = new Uint16Array(points.count);
  for (let i = 0; i < edges.count; i += 2) {
    const a = edges.getX(i),
      b = edges.getX(i + 1);
    links.add([Math.min(a, b), Math.max(a, b)].join('/'));
    degree[a] = (degree[a] ?? 0) + 1;
    degree[b] = (degree[b] ?? 0) + 1;
  }
  expect(links.size * 2).toBe(edges.count);
  const loose = Array.from(degree).flatMap((n, i) =>
    n === 1 ? [new THREE.Vector3().fromBufferAttribute(points, i).length()] : [],
  );
  expect(loose.length).toBeGreaterThan(30);
  expect(Math.min(...loose)).toBeGreaterThan(6);
  title.setVisible(false);
  title.setVisible(true);
  expect(title.group.children[0]).toBe(web);
  title.dispose();
  expect(scene.children).toHaveLength(0);
});

test('reduced motion stops title rotation and ignores pointer movement', () => {
  const title = createTitleSculpture(new THREE.Scene());
  title.setVisible(true);
  title.update(1, 1, -1);
  title.update(2, 1, -1);
  expect(title.group.rotation.y).toBeGreaterThan(0);
  title.update(3, 1, -1, true);
  expect(title.group.rotation.toArray().slice(0, 3)).toEqual([0, 0, 0]);
  title.update(8, -1, 1, true);
  expect(title.group.rotation.toArray().slice(0, 3)).toEqual([0, 0, 0]);
  title.dispose();
});

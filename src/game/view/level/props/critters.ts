import * as THREE from 'three/webgpu';
import type { Level } from '../../../../sim/level';
import type { ZonePalette } from '../harmony/zonePalettes';
import { readGround, type Spot } from '../litter/ground';
import { castMetal } from './castings';

const distance = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
export function serviceTracks(level: Level) {
  const tracks: Spot[] = [];
  if (level.tilesetId === 'wet_room_finale' || level.theme === 'hub' || !level.spawns.length) return tracks;
  const floor = readGround(level);
  const cells = floor.cells;
  for (let i = 0; i < Math.min(180, cells.length) && tracks.length < 3; i++) {
    const at = cells[((level.seed >>> 0) + i * 137) % cells.length];
    if (!at || distance(at, level.exit) < 20 || distance(at, level.start) < 4) continue;
    const gap = floor.wallGap(at.x, at.z);
    if (gap < 0.7 || gap > 1.8 || tracks.some((t) => distance(t, at) < 10)) continue;
    if (
      level.spawns.some((e) => distance(at, e) < (e.kind === 'understudy' ? 20 : 3)) ||
      level.obstacles?.some((o) => distance(at, o) < o.radius + 0.65) ||
      level.props.some((p) => distance(at, p) < 1.4) ||
      level.stations.some((p) => distance(at, p) < 3)
    )
      continue;
    tracks.push(at);
  }
  return tracks;
}

/** One draw for the whole floor. A slotted rotor on a pair of ribbed shoes. */
export function floorBots(level: Level, palette: ZonePalette) {
  const tracks = serviceTracks(level);
  if (!tracks.length) return;
  const shell = castMetal('impeller');
  shell.center();
  shell.computeBoundingBox();
  const size = (shell.boundingBox ?? new THREE.Box3()).getSize(new THREE.Vector3());
  shell.scale(0.16 / size.x, 0.07 / size.y, 0.16 / size.z);
  shell.translate(0, 0.078, 0);
  const points: number[] = [],
    colors: number[] = [];
  function part(g: THREE.BufferGeometry, tint: number) {
    const pos = g.getAttribute('position'),
      c = new THREE.Color(tint);
    for (let i = 0; i < (g.index?.count ?? pos.count); i++) {
      const j = g.index?.getX(i) ?? i;
      points.push(pos.getX(j), pos.getY(j), pos.getZ(j));
      colors.push(c.r, c.g, c.b);
    }
    g.dispose();
  }
  part(shell, palette.second);
  for (const side of [-1, 1]) {
    const shoe = new THREE.CylinderGeometry(0.041, 0.041, 0.045, 10);
    part(shoe.rotateZ(Math.PI / 2).translate(side * 0.063, 0.044, 0), palette.ink);
    part(new THREE.BoxGeometry(0.019, 0.015, 0.023).translate(side * 0.025, 0.073, 0.074), palette.light);
  }
  part(new THREE.BoxGeometry(0.051, 0.018, 0.074).translate(0, 0.116, 0), palette.accent);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.24 });
  const mesh = new THREE.InstancedMesh(geo, mat, tracks.length);
  mesh.name = 'floor-service';
  const pose = new THREE.Object3D();
  function move(time: number) {
    for (const [i, p] of tracks.entries()) {
      const t = (time * 0.22 + i * 0.37) % 1;
      const angle = i * 2.4 + (level.seed % 7);
      const u = Math.min(1, Math.max(0, (t - 0.18) * 3.2), Math.max(0, (1 - t) * 3.5));
      const offset = 0.36 * Math.cos(Math.PI * u);
      pose.position.set(p.x + offset * Math.sin(angle), 0.005, p.z + offset * Math.cos(angle));
      pose.rotation.y =
        angle + Math.PI * Math.min(1, t * 6) + Math.PI * Math.min(1, Math.max(0, (t - 0.55) * 6));
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  move(0);
  mesh.computeBoundingSphere();
  if (mesh.boundingSphere) mesh.boundingSphere.radius += 0.8;
  return {
    mesh,
    move,
    dispose() {
      mat.dispose();
      geo.dispose();
    },
  };
}

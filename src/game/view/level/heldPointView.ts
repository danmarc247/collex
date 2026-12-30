/**
 * Signs of a side room the player starts and then holds: a defence or a salvage. A ring on the floor shows
 * where to stay, a second one grows inside it with the work, and the case over the furniture shows that
 * something is left. Nothing flashes, and the shapes say the same as the colour.
 */
import * as THREE from 'three/webgpu';
import type { Level } from '../../../sim/level';
import { observeWorld } from '../../../sim/observations';
import { SIDE_ROOM } from '../../../sim/systems';
import { castModel } from '../actors/foundry';
import type { PointOfInterestView } from './pointView.types';

const TEAL = 0x18e0d0;
const RING = { width: 0.12, segments: 48, height: 0.05 } as const;
const SIGN_HEIGHT = 2.1;

export function createHeldPointView(
  parent: THREE.Object3D,
  point: NonNullable<Level['point']>,
  kind: 'defence' | 'salvage',
): PointOfInterestView {
  const { radius } = SIDE_ROOM[kind];
  const group = new THREE.Group();
  group.name = 'side_room';
  group.position.set(point.x, 0, point.z);
  parent.add(group);

  const line = new THREE.MeshBasicNodeMaterial({ color: TEAL, transparent: true, opacity: 0.85 });
  const lit = new THREE.MeshStandardNodeMaterial({
    color: TEAL,
    emissive: TEAL,
    emissiveIntensity: 0.9,
    roughness: 0.5,
  });
  const outer = new THREE.RingGeometry(radius - RING.width, radius, RING.segments);
  const inner = new THREE.RingGeometry(1 - RING.width, 1, RING.segments);
  const prize = castModel('detail_prize');
  const flat = (geometry: THREE.BufferGeometry, name: string) => {
    const mesh = new THREE.Mesh(geometry, line);
    mesh.name = name;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = RING.height;
    group.add(mesh);
    return mesh;
  };
  const edge = flat(outer, 'side_room_edge');
  const work = flat(inner, 'side_room_work');
  const sign = new THREE.Mesh(prize, lit);
  sign.name = 'side_room_case';
  sign.position.y = SIGN_HEIGHT;
  group.add(sign);

  return {
    group,
    update(sim, frame, reducedMotion) {
      const now = observeWorld(sim).point;
      if (!now) return;
      group.visible = !now.used;
      edge.visible = now.seen;
      work.visible = now.started && now.progress > 0;
      const size = Math.max(0.01, now.progress * radius);
      work.scale.set(size, size, 1);
      sign.rotation.y = frame.azimuth + (reducedMotion ? 0 : frame.time * 1.2);
    },
    dispose() {
      group.removeFromParent();
      for (const part of [line, lit, outer, inner, prize]) part.dispose();
    },
  };
}

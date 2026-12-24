/**
 * Signs over the locked store and the rigged offer. The furniture itself is an ordinary prop of the kit.
 * Store: a padlock that springs open, and an arrow over every living guard. Offer: the item over a
 * three-sided warning sign; both are gone once it is taken. Shape tells the states apart, not only colour.
 */
import * as THREE from 'three/webgpu';
import type { Level } from '../../../sim/level';
import { observedEnemy, observeWorld } from '../../../sim/observations';
import type { Sim } from '../../../sim/world/sim';
import type { FrameInfo } from '../types';

const AMBER = 0xffb347;
const STEEL = 0x8a929b;
const HEIGHT = { store: 2.5, offer: 1.75 } as const;
/**
 * Arrow over a guard: middle over the floor, radius and length in metres. Unlit and with a dark outline,
 * so it keeps its colour and edge in front of lamps, fires and pale floors.
 */
const ARROW = { height: 2.85, radius: 0.27, length: 0.52, color: 0xff9a1f, outline: 1.45 } as const;

export interface PointOfInterestView {
  readonly group: THREE.Group;
  update(sim: Sim, frame: FrameInfo, reducedMotion: boolean): void;
  dispose(): void;
}

const lamp = (color: number) =>
  new THREE.MeshStandardNodeMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.5 });

export function createPointOfInterestView(parent: THREE.Object3D, level: Level): PointOfInterestView | null {
  const { point } = level;
  if (!point) return null;
  const group = new THREE.Group();
  group.name = 'point_of_interest';
  const sign = new THREE.Group();
  sign.position.set(point.x, HEIGHT[point.kind], point.z);
  group.add(sign);
  parent.add(group);

  const lit = lamp(AMBER);
  const spent = new THREE.MeshStandardNodeMaterial({ color: STEEL, roughness: 0.6, metalness: 0.4 });
  const owned: { dispose(): void }[] = [lit, spent];
  const add = (geometry: THREE.BufferGeometry, name: string, to: THREE.Object3D = sign): THREE.Mesh => {
    if (!owned.includes(geometry)) owned.push(geometry);
    const mesh = new THREE.Mesh(geometry, lit);
    mesh.name = name;
    to.add(mesh);
    return mesh;
  };

  const store = point.kind === 'store';
  const arrows: THREE.Mesh[] = [];
  const lock: THREE.Mesh[] = [];
  let shackle: THREE.Mesh | null = null;
  let prize: THREE.Mesh | null = null;
  if (store) {
    lock.push(add(new THREE.BoxGeometry(0.42, 0.34, 0.14), 'lock_body'));
    shackle = add(new THREE.TorusGeometry(0.14, 0.035, 8, 16, Math.PI), 'lock_shackle');
    shackle.position.y = 0.17;
    lock.push(shackle);
    const cone = new THREE.ConeGeometry(ARROW.radius, ARROW.length, 4);
    cone.rotateX(Math.PI);
    const fill = new THREE.MeshBasicNodeMaterial({ color: ARROW.color });
    const edge = new THREE.MeshBasicNodeMaterial({ color: 0x000000, side: THREE.BackSide });
    owned.push(fill, edge);
    const guards = level.spawns.filter((s) => s.pack === point.pack).length;
    for (let i = 0; i < guards; i++) {
      const arrow = add(cone, `guard_mark_${i}`, group);
      arrow.material = fill;
      const outline = add(cone, 'guard_mark_edge', arrow);
      outline.material = edge;
      outline.scale.setScalar(ARROW.outline);
      arrows.push(arrow);
    }
  } else {
    prize = add(new THREE.OctahedronGeometry(0.2, 0), 'offer_item');
    prize.position.y = 0.42;
    add(new THREE.TorusGeometry(0.3, 0.04, 4, 3), 'offer_warning').rotation.z = Math.PI / 2;
  }

  return {
    group,
    update(sim, frame, reducedMotion) {
      const world = observeWorld(sim);
      const now = world.point;
      if (!now) return;
      // Towards the camera, so the sign reads from every side.
      sign.rotation.y = frame.azimuth;
      if (!store) {
        sign.visible = !now.used;
        if (prize) prize.rotation.y = reducedMotion ? 0 : frame.time * 1.2;
        return;
      }
      for (const part of lock) part.material = now.used ? spent : lit;
      shackle?.position.set(now.used ? 0.14 : 0, now.used ? 0.27 : 0.17, 0);
      if (shackle) shackle.rotation.z = now.used ? -0.5 : 0;
      const bob = reducedMotion ? 0 : Math.sin(frame.time * 3) * 0.06;
      arrows.forEach((arrow, i) => {
        const guard = now.guards[i];
        arrow.visible = guard !== undefined;
        if (!guard) return;
        const body = observedEnemy(world, guard.id);
        const to = body?.position ?? guard;
        const from = body?.previous ?? to;
        arrow.position.set(
          from.x + (to.x - from.x) * frame.alpha,
          ARROW.height + bob,
          from.z + (to.z - from.z) * frame.alpha,
        );
      });
    },
    dispose() {
      group.removeFromParent();
      for (const part of owned) part.dispose();
    },
  };
}

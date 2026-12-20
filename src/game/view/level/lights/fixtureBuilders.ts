/**
 * Light fixture models: what a level light looks like as an object.
 *
 * Glowing parts use effect FX.LAMP (colour and brightness come from the instance: the level
 * light's colour and its flicker level) or FX.FLAME (barrel fire tongues, alpha-cut noise).
 * `anchor` says where the instance sits: 'light' at the light's (x, y, z), 'ground' at (x, 0, z).
 * Kinds with a pole get one from the shared pole mesh, scaled to the light height.
 */
import * as THREE from 'three/webgpu';
import type { LevelLight } from '../../../../sim/level/schema';
import { DETAIL, FX, PartKit } from '../kit/partKit';
import { C } from '../props/propBuilders';

type LightKind = LevelLight['kind'];

export interface FixtureSpec {
  anchor: 'light' | 'ground';
  /** Pole from the ground up to (light y + poleTop). Null: no pole. */
  poleTop: number | null;
  build(k: PartKit): void;
}

const metal = { roughness: 0.5, metalness: 0.7 };
const lamp = (strength: number) => ({ emissive: strength, fx: FX.LAMP, roughness: 0.3 });

/** Rectangular tapered frustum with base at y = 0 and top at y = h (12 tris). */
function taperedBox(wBot: number, dBot: number, wTop: number, dTop: number, h: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const isTop = pos.getY(i) > 0;
    const w = isTop ? wTop : wBot;
    const d = isTop ? dTop : dBot;
    pos.setXYZ(i, pos.getX(i) * w, isTop ? h : 0, pos.getZ(i) * d);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export const FIXTURES: Record<LightKind, FixtureSpec> = {
  tube: {
    anchor: 'light',
    poleTop: null,
    build(k) {
      k.box(1.3, 0.06, 0.14, 0, 0.03, 0, C.darkSteel, metal);
      k.add(new THREE.CylinderGeometry(0.025, 0.025, 1.2, 6), 0, 0, 0, 0xffffff, {
        ...lamp(1),
        rot: [0, 0, Math.PI / 2],
      });
      k.rod([-0.55, 0.09, 0], [-0.55, 0.8, 0], 0.006, C.rubber, {}, 3);
      k.rod([0.55, 0.09, 0], [0.55, 0.8, 0], 0.006, C.rubber, {}, 3);
    },
  },
  sign: {
    anchor: 'ground',
    poleTop: null,
    build(k) {
      // Heavy bolted base plate (tapered brutalist plinth, 12 tris).
      k.add(taperedBox(1.86, 0.44, 1.66, 0.28, 0.18), 0, 0, 0, C.darkSteel, {
        ...metal,
        detail: DETAIL.RUST,
      });
      // Reinforced industrial gantry uprights.
      k.box(0.1, 2.74, 0.16, -0.76, 0.18, 0, C.darkSteel, metal);
      k.box(0.1, 2.74, 0.16, 0.76, 0.18, 0, C.darkSteel, metal);
      k.box(1.5, 0.1, 0.18, 0, 1.8, 0, C.steel, metal);
      // Hooded backlit lightbox frame with side fins and louvers.
      k.box(1.18, 0.9, 0.14, 0, 1.9, -0.02, C.rubber, metal);
      k.box(1.76, 0.09, 0.36, 0, 2.84, 0.08, C.darkSteel, { ...metal, rot: [0.22, 0, 0] });
      k.box(0.045, 0.88, 0.24, -0.61, 1.91, 0.05, C.steel, metal);
      k.box(0.045, 0.88, 0.24, 0.61, 1.91, 0.05, C.steel, metal);
      for (const side of [-1, 1] as const) {
        for (const y of [2.16, 2.54]) {
          k.add(new THREE.PlaneGeometry(0.085, 0.22), side * 0.67, y, 0.04, C.steel, {
            ...metal,
            rot: [0.55, 0, 0],
          });
        }
      }
      k.panel(1.12, 0.8, 0, 2.35, 0.055, 0xffffff, lamp(1));
      k.box(1.16, 0.05, 0.03, 0, 2.34, 0.072, C.darkSteel, metal);
    },
  },
  flood: {
    anchor: 'light',
    poleTop: -0.1,
    build(k) {
      k.box(0.8, 0.45, 0.3, 0, -0.2, 0, C.darkSteel, { ...metal, rot: [0.9, 0, 0] });
      k.add(new THREE.PlaneGeometry(0.68, 0.36), 0, -0.24, 0.12, 0xffffff, {
        ...lamp(1),
        rot: [0.9 - Math.PI / 2, 0, 0],
      });
      k.box(0.06, 0.4, 0.06, 0, -0.35, -0.1, C.darkSteel, metal);
    },
  },
  crt: {
    anchor: 'ground',
    poleTop: null,
    build(k) {
      // Grounded weighted plinth base.
      k.add(taperedBox(0.58, 0.46, 0.34, 0.24, 0.24), 0, 0, 0, C.darkSteel, {
        ...metal,
        detail: DETAIL.RUST,
      });
      // Twin structural steel struts + mid tie-plate + central conduit stanchion.
      k.box(0.065, 1.64, 0.11, -0.13, 0.24, -0.02, C.darkSteel, metal);
      k.box(0.065, 1.64, 0.11, 0.13, 0.24, -0.02, C.darkSteel, metal);
      k.box(0.32, 0.07, 0.07, 0, 1.04, -0.02, C.steel, metal);
      k.rod(
        [0, 0.24, -0.03],
        [0, 1.9, -0.03],
        0.03,
        C.rust,
        {
          roughness: 0.7,
          metalness: 0.5,
          detail: DETAIL.RUST,
        },
        4,
      );
      // Mounting yoke + recessed hooded brutalist monitor shroud with angled bevel visor.
      k.box(0.72, 0.09, 0.44, 0, 1.86, 0.02, C.darkSteel, metal);
      k.add(taperedBox(0.7, 0.52, 0.52, 0.38, 0.4), 0, 2.21, 0.16, C.plastic, {
        roughness: 0.58,
        detail: DETAIL.PLASTIC,
        rot: [-Math.PI / 2, 0, 0],
      });
      k.box(0.055, 0.52, 0.18, -0.325, 1.95, 0.21, C.darkSteel, metal);
      k.box(0.055, 0.52, 0.18, 0.325, 1.95, 0.21, C.darkSteel, metal);
      k.box(0.72, 0.06, 0.28, 0, 2.45, 0.2, C.steel, { ...metal, rot: [0.3, 0, 0] });
      k.panel(0.56, 0.38, 0, 2.21, 0.18, 0xffffff, { ...lamp(1), rot: [0.06, 0, 0] });
    },
  },
  sodium: {
    anchor: 'light',
    poleTop: 0.05,
    build(k) {
      k.box(0.7, 0.14, 0.34, 0, 0.02, 0, C.steel, { ...metal, detail: DETAIL.RUST });
      k.add(new THREE.PlaneGeometry(0.56, 0.24), 0, -0.06, 0, 0xffffff, {
        ...lamp(1),
        rot: [Math.PI / 2, 0, 0],
      });
    },
  },
  barrel_fire: {
    anchor: 'ground',
    poleTop: null,
    build(k) {
      k.cyl(0.3, 0.3, 0.88, 0, 0, 0, C.rust, { roughness: 0.85, metalness: 0.3, detail: DETAIL.RUST }, 12);
      k.ring(0.3, 0.02, 0, 0.88, 0, C.darkSteel, metal, 16);
      // Embers and three crossed flame cards.
      k.cyl(0.27, 0.27, 0.02, 0, 0.8, 0, 0xff7a20, lamp(1.4), 12);
      for (let i = 0; i < 3; i++)
        k.add(new THREE.PlaneGeometry(0.55, 0.8), 0, 1.2, 0, 0xffa040, {
          emissive: 1.2,
          fx: FX.FLAME,
          rot: [0, (i * Math.PI) / 3, 0],
        });
    },
  },
  emergency: {
    anchor: 'light',
    poleTop: null,
    build(k) {
      k.box(0.22, 0.1, 0.22, 0, -0.1, 0, C.darkSteel, metal);
      k.cyl(0.09, 0.1, 0.16, 0, -0.02, 0, 0xffffff, lamp(1), 10);
      k.rod([0, 0.15, 0], [0, 0.5, 0], 0.01, C.darkSteel, metal, 4);
    },
  },
};

export function buildFixtureGeometry(kind: LightKind): THREE.BufferGeometry {
  const k = new PartKit();
  FIXTURES[kind].build(k);
  return k.build();
}

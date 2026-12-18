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
    anchor: 'light',
    poleTop: null,
    build(k) {
      k.box(1.7, 0.95, 0.08, 0, -0.47, -0.06, C.rubber, metal);
      // Glyph-like strokes: a frame and a few bars.
      k.box(1.6, 0.04, 0.03, 0, 0.38, 0, 0xffffff, lamp(1));
      k.box(1.6, 0.04, 0.03, 0, -0.38, 0, 0xffffff, lamp(1));
      k.box(0.04, 0.8, 0.03, -0.78, -0.4, 0, 0xffffff, lamp(1));
      k.box(0.04, 0.8, 0.03, 0.78, -0.4, 0, 0xffffff, lamp(1));
      const bars: [number, number, number][] = [
        [-0.5, 0.5, 0],
        [-0.3, 0.3, 1],
        [0, 0.55, 0],
        [0.25, 0.2, 1],
        [0.5, 0.45, 0],
      ];
      for (const [x, h, tilt] of bars)
        k.box(0.05, h, 0.03, x, -h / 2, 0, 0xffffff, { ...lamp(1), rot: [0, 0, tilt ? 0.5 : 0] });
      k.rod([-0.6, 0, -0.1], [-0.6, 0, -0.6], 0.02, C.darkSteel, metal, 4);
      k.rod([0.6, 0, -0.1], [0.6, 0, -0.6], 0.02, C.darkSteel, metal, 4);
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
    anchor: 'light',
    poleTop: -0.3,
    build(k) {
      k.box(0.62, 0.52, 0.5, 0, -0.26, 0, C.plastic, { roughness: 0.6, detail: DETAIL.PLASTIC });
      k.panel(0.5, 0.38, 0, 0, 0.255, 0xffffff, lamp(1));
      k.box(0.3, 0.04, 0.3, 0, -0.3, 0, C.darkSteel, metal);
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

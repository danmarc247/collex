/**
 * Procedural 3D Enemy Ornaments (ref-24.jpg & ref-32.jpg):
 *  - Symmetrical Chrome-White Rorschach Horned Crown (ref-32.jpg) for super-large Bosses (`understudy`).
 *  - Orbiting Jagged Black-and-White Calligraphic Filigree Shards (ref-24.jpg) for Rare Elites.
 *
 * Pure WebGPU/TSL MeshStandardNodeMaterial, shared geometry & material (zero extra allocations).
 */
import * as THREE from 'three/webgpu';
import { GeoBuilder } from './prop-geo';

export const BOSS_CROWN = 'boss-rorschach-crown';
export const ELITE_FILIGREE = 'elite-filigree-shards';

export interface OrnamentLibrary {
  readonly crownGeometry: THREE.BufferGeometry;
  readonly filigreeGeometry: THREE.BufferGeometry;
  readonly material: THREE.Material;
  /** Empty nodes that place an ornament on a figure; it is drawn instanced under the node's name. */
  bossCrown(): THREE.Object3D;
  eliteFiligree(): THREE.Object3D;
  dispose(): void;
}

function buildBossCrownGeo(): THREE.BufferGeometry {
  // ref-32.jpg: Sweeping symmetrical chrome-white antlers/horns + jagged skull crest.
  const b = new GeoBuilder();
  const WHITE = 0xf4f4f8;
  const DARK = 0x0a0a0d;
  // Central etched Rorschach forehead crest.
  b.box(0.12, 0.36, 0.08, WHITE, 0.8, { p: [0, 0.16, 0.08] });
  b.box(0.06, 0.24, 0.1, DARK, 0, { p: [0, 0.12, 0.1] });
  // Sweeping symmetrical curved outer horns (left & right).
  for (const side of [-1, 1] as const) {
    // Lower sweeping sweep out & up.
    b.cyl(0.032, 0.055, 0.42, 6, WHITE, 0.9, {
      p: [side * 0.24, 0.18, 0.02],
      r: [0, 0, -side * 0.92],
    });
    b.cyl(0.022, 0.034, 0.44, 6, WHITE, 1.1, {
      p: [side * 0.46, 0.44, 0.0],
      r: [0.15, 0, -side * 0.32],
    });
    b.cyl(0.008, 0.024, 0.34, 6, WHITE, 1.3, {
      p: [side * 0.48, 0.76, 0.04],
      r: [0.22, 0, side * 0.25],
    });
    // Inner curled Rorschach secondary antler.
    b.cyl(0.018, 0.032, 0.34, 6, DARK, 0, {
      p: [side * 0.18, 0.42, -0.02],
      r: [-0.2, 0, -side * 0.45],
    });
    b.cyl(0.01, 0.02, 0.28, 6, WHITE, 1.0, {
      p: [side * 0.12, 0.64, 0.04],
      r: [0.18, 0, side * 0.55],
    });
  }
  return b.build();
}

function buildEliteFiligreeGeo(): THREE.BufferGeometry {
  // ref-24.jpg: Razor-sharp orbiting black-and-white calligraphic ribbon arcs around elite torso.
  const b = new GeoBuilder();
  const WHITE = 0xf4f4f8;
  const INK = 0x060608;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const rad = 0.52 + (i % 2) * 0.12;
    const y = 0.72 + (i % 3) * 0.24;
    b.box(0.035, 0.46, 0.09, i % 2 === 0 ? WHITE : INK, i % 2 === 0 ? 1.1 : 0, {
      p: [Math.cos(a) * rad, y, Math.sin(a) * rad],
      r: [0.32, a, 0.48 * (i % 2 === 0 ? 1 : -1)],
    });
  }
  // Sharp tilted calligraphic halo ring.
  b.torus(0.62, 0.018, 16, WHITE, 1.2, { p: [0, 1.15, 0], r: [Math.PI / 2 + 0.35, 0.2, 0] });
  return b.build();
}

export function createOrnamentLibrary(): OrnamentLibrary {
  const crownGeo = buildBossCrownGeo();
  const filigreeGeo = buildEliteFiligreeGeo();
  const mat = new THREE.MeshStandardNodeMaterial({
    vertexColors: true,
    roughness: 0.22,
    metalness: 0.72,
  });
  mat.name = 'enemy-ornaments';

  const node = (name: string, y: number) => {
    const o = new THREE.Object3D();
    o.name = name;
    o.position.y = y;
    return o;
  };
  return {
    crownGeometry: crownGeo,
    filigreeGeometry: filigreeGeo,
    material: mat,
    bossCrown: () => node(BOSS_CROWN, 1.55),
    eliteFiligree: () => node(ELITE_FILIGREE, 0),
    dispose() {
      crownGeo.dispose();
      filigreeGeo.dispose();
      mat.dispose();
    },
  };
}

/** Models of the slag canister and the coolant standpipe, for InstancedMesh; pivot on the floor. */
import type * as THREE from 'three/webgpu';
import { PartKit } from './kit/partKit';

/** Height and radius of the glowing window ring of a canister. */
export const CANISTER_GLOW = { y: 0.5, radius: 0.268, height: 0.13 } as const;

const STEEL = 0x8a929b;
const GUNMETAL = 0x4a515a;
const BLACK = 0x0b0d10;
const COPPER = 0xb4683a;
const RUSTRED = 0x7c2f1c;
const AMBER = 0xffb347;
const ICE = 0xbfe3f5;
const PIPE = 0x3f6f86;

const brushed = { roughness: 0.38, metalness: 0.8 };
const cast = { roughness: 0.62, metalness: 0.65 };
const copper = { roughness: 0.35, metalness: 0.85 };
const painted = { roughness: 0.55, metalness: 0.35 };

/** Squat pressure drum in a steel cage; a ring around its middle is left open for the glow of the slag. */
export function buildSlagCanister(): THREE.BufferGeometry {
  const k = new PartKit();
  k.cyl(0.34, 0.36, 0.06, 0, 0, 0, GUNMETAL, cast, 16);
  k.cyl(0.27, 0.29, 0.38, 0, 0.06, 0, RUSTRED, painted, 18);
  k.cyl(0.24, 0.24, 0.13, 0, 0.44, 0, BLACK, { roughness: 0.9 }, 18);
  k.cyl(0.29, 0.27, 0.22, 0, 0.57, 0, RUSTRED, painted, 18);
  k.cyl(0.16, 0.29, 0.08, 0, 0.79, 0, GUNMETAL, cast, 18);
  for (const y of [0.08, 0.43, 0.58, 0.78]) k.ring(0.29, 0.018, 0, y, 0, STEEL, brushed, 20);
  // Cage: four posts and two hoops.
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const x = Math.cos(a) * 0.34;
    const z = Math.sin(a) * 0.34;
    k.rod([x, 0.04, z], [x, 0.86, z], 0.02, STEEL, brushed, 8);
  }
  k.ring(0.34, 0.016, 0, 0.3, 0, STEEL, brushed, 20);
  k.ring(0.34, 0.02, 0, 0.86, 0, STEEL, brushed, 20);
  // Hazard paint around the shoulder.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    k.box(0.012, 0.07, 0.13, Math.cos(a) * 0.288, 0.64, Math.sin(a) * 0.288, i % 2 ? BLACK : AMBER, {
      roughness: 0.7,
      rot: [0, -a, 0],
    });
  }
  // Valve and filler neck.
  k.cyl(0.06, 0.07, 0.09, 0, 0.87, 0, COPPER, copper, 12);
  k.cyl(0.02, 0.02, 0.08, 0, 0.95, 0, STEEL, brushed, 8);
  k.ring(0.08, 0.014, 0, 1.02, 0, 0x9c2230, { roughness: 0.5, metalness: 0.4 }, 14);
  return k.build();
}

/** The foot that a standpipe keeps when it is broken. */
function pipeFoot(k: PartKit): void {
  k.box(0.52, 0.04, 0.52, 0, 0, 0, GUNMETAL, cast);
  for (const x of [-0.21, 0.21])
    for (const z of [-0.21, 0.21]) k.cyl(0.02, 0.02, 0.016, x, 0.04, z, STEEL, brushed, 6);
  k.cyl(0.19, 0.21, 0.07, 0, 0.04, 0, STEEL, brushed, 14);
  k.cyl(0.13, 0.13, 0.22, 0, 0.11, 0, PIPE, painted, 14);
}

/** Coolant standpipe: insulated pipe with flanges, frost collars, a hand valve and a gauge. */
export function buildCoolantPipe(): THREE.BufferGeometry {
  const k = new PartKit();
  pipeFoot(k);
  k.cyl(0.13, 0.13, 1.05, 0, 0.33, 0, PIPE, painted, 14);
  for (const y of [0.33, 0.8, 1.26]) {
    k.cyl(0.185, 0.185, 0.035, 0, y, 0, STEEL, brushed, 14);
    k.cyl(0.185, 0.185, 0.035, 0, y + 0.045, 0, GUNMETAL, cast, 14);
  }
  for (const y of [0.52, 1.02]) k.ring(0.137, 0.022, 0, y, 0, ICE, { roughness: 0.3, emissive: 0.7 }, 16);
  // Elbow back into the wall side and a second, thinner line beside it.
  k.cyl(0.14, 0.13, 0.1, 0, 1.36, 0, COPPER, copper, 14);
  k.rod([0, 1.42, 0], [0.3, 1.42, 0], 0.09, PIPE, painted, 12);
  k.rod([0.3, 0.04, 0], [0.3, 1.42, 0], 0.05, COPPER, copper, 10);
  // Valve wheel and gauge.
  k.rod([0, 0.67, 0.12], [0, 0.67, 0.27], 0.022, STEEL, brushed, 8);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const b = ((i + 1) / 10) * Math.PI * 2;
    k.rod(
      [Math.cos(a) * 0.11, 0.67 + Math.sin(a) * 0.11, 0.26],
      [Math.cos(b) * 0.11, 0.67 + Math.sin(b) * 0.11, 0.26],
      0.014,
      0x9c2230,
      { roughness: 0.5, metalness: 0.4 },
      6,
    );
  }
  k.rod([-0.11, 0.67, 0.26], [0.11, 0.67, 0.26], 0.01, STEEL, brushed, 6);
  k.rod([0, 0.56, 0.26], [0, 0.78, 0.26], 0.01, STEEL, brushed, 6);
  k.rod([0, 1.12, 0.12], [0, 1.12, 0.17], 0.07, STEEL, brushed, 14);
  k.rod([0, 1.12, 0.168], [0, 1.12, 0.172], 0.055, ICE, { emissive: 1.1 }, 14);
  return k.build();
}

/** What is left of a standpipe: the foot and torn sheet metal around the hole. */
export function buildBrokenPipe(): THREE.BufferGeometry {
  const k = new PartKit();
  pipeFoot(k);
  k.cyl(0.11, 0.11, 0.01, 0, 0.325, 0, BLACK, { roughness: 0.9 }, 14);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const h = 0.08 + ((i * 5) % 7) * 0.018;
    k.box(0.012, h, 0.09, Math.cos(a) * 0.15, 0.31, Math.sin(a) * 0.15, i % 3 ? PIPE : STEEL, {
      ...painted,
      rot: [0, -a, -0.45],
    });
  }
  k.rod([0.3, 0.04, 0], [0.3, 0.42, 0], 0.05, COPPER, copper, 10);
  k.rod([0.3, 0.42, 0], [0.38, 0.55, 0.05], 0.05, COPPER, copper, 10);
  return k.build();
}

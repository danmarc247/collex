/**
 * Hard-surface sci-fi chassis of enemies and outpost units: rigid plates that follow the bones of
 * the figure's hidden skinned mesh. Drawn instanced (figureBatches.ts), so 11 geometries and 3
 * materials serve every figure on screen.
 */
import * as THREE from 'three/webgpu';
import { NEVER_DRAWN } from '../../../engine/warmup';
import type { EnemyKind } from '../../../sim/level';
import type { CharacterRig } from './character';
import type { FigureBatches, FigurePart } from './figureBatches';

export interface SciFiChassis {
  /** What to draw for this figure, see FigureBatches. */
  readonly parts: readonly FigurePart[];
  dispose(): void;
}

/** Names without dots: the glTF loader turns 'upperleg.l' into 'upperlegl'. */
function findBone(root: THREE.Object3D, names: readonly string[]): THREE.Object3D | null {
  let hit: THREE.Object3D | null = null;
  root.traverse((o) => {
    if (hit) return;
    const n = o.name.toLowerCase().replaceAll('.', '');
    for (const target of names) {
      if (n === target || n.endsWith(target)) {
        hit = o;
        return;
      }
    }
  });
  return hit;
}

const DEFAULT_PALETTE = { body: 0x15181e, plate: 0x2a303a, optic: 0xff2442, bulk: 1.0 };
const ARCHETYPE_PALETTE: Record<string, typeof DEFAULT_PALETTE> = {
  standin: { body: 0x15181e, plate: 0x2a303a, optic: 0xff2442, bulk: 1.0 },
  runner: { body: 0x111318, plate: 0x202630, optic: 0x18e0d0, bulk: 0.84 },
  enforcer: { body: 0x181c24, plate: 0x3a4250, optic: 0xff8a1f, bulk: 1.24 },
  heretic: { body: 0x16121c, plate: 0x2e2438, optic: 0xd926ff, bulk: 1.04 },
  understudy: { body: 0x0b0d12, plate: 0xd0d4dc, optic: 0xff2442, bulk: 1.38 },
  cast: { body: 0x1c2028, plate: 0x454e5c, optic: 0x18e0d0, bulk: 1.02 },
};

export type Finish = 'dark' | 'plate' | 'optic';

export function createOpticMaterial(): THREE.MeshStandardNodeMaterial {
  const optic = new THREE.MeshStandardNodeMaterial({ color: 0x050507, roughness: 0.1, metalness: 0.1 });
  optic.emissiveNode = THREE.TSL.instanceColor.mul(1.6);
  optic.name = 'chassis_optic';
  return optic;
}

/** Three finishes for all archetypes; the archetype colour comes per instance. */
function createFinishes(): Record<Finish, THREE.MeshStandardNodeMaterial> {
  const dark = new THREE.MeshStandardNodeMaterial({ roughness: 0.48, metalness: 0.62 });
  const plate = new THREE.MeshStandardNodeMaterial({ roughness: 0.28, metalness: 0.78 });
  const optic = createOpticMaterial();
  dark.name = 'chassis_dark';
  plate.name = 'chassis_plate';
  return { dark, plate, optic };
}

interface SharedGeos {
  helm: THREE.BufferGeometry;
  visor: THREE.BufferGeometry;
  torso: THREE.BufferGeometry;
  breast: THREE.BufferGeometry;
  pelvis: THREE.BufferGeometry;
  arm: THREE.BufferGeometry;
  leg: THREE.BufferGeometry;
  /** Role-distinct silhouette attachments (zero per-enemy allocations). */
  enforcerPauldron: THREE.BufferGeometry;
  hereticCrest: THREE.BufferGeometry;
  runnerCowl: THREE.BufferGeometry;
  bossCrown: THREE.BufferGeometry;
}

function createGeos(): SharedGeos {
  return {
    helm: new THREE.OctahedronGeometry(0.19, 1),
    visor: new THREE.BoxGeometry(0.26, 0.045, 0.1),
    torso: new THREE.CylinderGeometry(0.24, 0.18, 0.44, 6),
    breast: new THREE.BoxGeometry(0.38, 0.26, 0.24),
    pelvis: new THREE.CylinderGeometry(0.18, 0.16, 0.22, 6),
    arm: new THREE.CylinderGeometry(0.068, 0.048, 0.56, 5),
    leg: new THREE.CylinderGeometry(0.092, 0.06, 0.78, 5),
    enforcerPauldron: new THREE.BoxGeometry(0.66, 0.18, 0.34),
    hereticCrest: new THREE.ConeGeometry(0.11, 0.54, 4),
    runnerCowl: new THREE.ConeGeometry(0.16, 0.38, 5),
    bossCrown: new THREE.TorusGeometry(0.32, 0.036, 6, 16),
  };
}

/** Which finish each part wears, whether it casts a shadow, and how many of it a figure has. */
const PARTS: Record<keyof SharedGeos, { finish: Finish; shadow?: boolean; perFigure?: number }> = {
  helm: { finish: 'plate', shadow: true },
  visor: { finish: 'optic' },
  torso: { finish: 'dark', shadow: true },
  breast: { finish: 'plate' },
  pelvis: { finish: 'dark' },
  arm: { finish: 'plate', perFigure: 2 },
  leg: { finish: 'plate', perFigure: 2 },
  enforcerPauldron: { finish: 'plate', shadow: true },
  hereticCrest: { finish: 'optic' },
  runnerCowl: { finish: 'dark' },
  bossCrown: { finish: 'optic' },
};

/** Adds the chassis batches for up to `figures` figures. Returns their disposer. */
export function addChassisBatches(batches: FigureBatches, figures: number): () => void {
  const geos = createGeos();
  const finishes = createFinishes();
  for (const name of Object.keys(PARTS) as (keyof SharedGeos)[]) {
    const { finish, shadow, perFigure } = PARTS[name];
    batches.add({
      key: name,
      geometry: geos[name],
      material: finishes[finish],
      capacity: figures * (perFigure ?? 1),
      tinted: true,
      castShadow: shadow ?? false,
    });
  }
  return () => {
    for (const g of Object.values(geos)) g.dispose();
    for (const m of Object.values(finishes)) m.dispose();
  };
}

const paletteColors = new Map<string, Record<Finish, THREE.Color>>();
function colorsOf(kind: string, pal: { body: number; plate: number; optic: number }) {
  let c = paletteColors.get(kind);
  if (!c) {
    c = {
      dark: new THREE.Color(pal.body),
      plate: new THREE.Color(pal.plate),
      optic: new THREE.Color(pal.optic),
    };
    paletteColors.set(kind, c);
  }
  return c;
}

/** Hides the rig's own skinned mesh and describes the chassis that is drawn on its bones instead. */
export function attachSciFiChassis(rig: CharacterRig, kind: EnemyKind | 'cast'): SciFiChassis {
  rig.mesh.visible = false;
  rig.mesh.userData[NEVER_DRAWN] = true;

  const pal = ARCHETYPE_PALETTE[kind] ?? DEFAULT_PALETTE;
  const colors = colorsOf(kind, pal);
  const b = pal.bulk;
  const parts: FigurePart[] = [];
  const mount = (
    bone: THREE.Object3D | null,
    name: keyof SharedGeos,
    at: [number, number, number],
    scale: [number, number, number],
    rotX = 0,
  ) => {
    if (!bone) return;
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, 0, 0)),
      new THREE.Vector3(...scale),
    );
    parts.push({ key: name, node: bone, local, color: colors[PARTS[name].finish] });
  };

  const head = findBone(rig.root, ['head']);
  const chest = findBone(rig.root, ['chest', 'spine']);
  const hips = findBone(rig.root, ['hips', 'pelvis']);

  mount(head, 'helm', [0, 0.17, 0], [0.92 * b, 1.08 * b, 1.05 * b]);
  mount(head, 'visor', [0, 0.17, 0.14 * b], [b, b, b]);
  // Role-distinct top-down silhouette markers.
  if (kind === 'runner') mount(head, 'runnerCowl', [0, 0.24, -0.14 * b], [1, 1, 1], -Math.PI * 0.38);
  else if (kind === 'heretic') mount(head, 'hereticCrest', [0, 0.44 * b, -0.02], [1, 1, 1]);
  else if (kind === 'understudy') mount(head, 'bossCrown', [0, 0.36 * b, 0], [1, 1, 1], Math.PI * 0.5);

  mount(chest, 'torso', [0, 0.16, 0], [1.12 * b, 1, 0.78 * b]);
  mount(chest, 'breast', [0, 0.22, 0.05], [b, 1, b]);
  if (kind === 'enforcer' || kind === 'understudy') mount(chest, 'enforcerPauldron', [0, 0.34, 0], [b, b, b]);

  mount(hips, 'pelvis', [0, 0, 0], [b, 1, b]);
  // The +y axis of a limb bone points to the hand or foot; the hip is 0.52 m above the floor.
  for (const names of [
    ['upperarml', 'arml'],
    ['upperarmr', 'armr'],
  ])
    mount(findBone(rig.root, names), 'arm', [0, 0.24, 0], [b, 1, b]);
  for (const names of [
    ['upperlegl', 'thighl'],
    ['upperlegr', 'thighr'],
  ])
    mount(findBone(rig.root, names), 'leg', [0, 0.26, 0], [b, 0.66, b]);

  return {
    parts,
    dispose() {
      rig.mesh.visible = true;
      rig.mesh.userData[NEVER_DRAWN] = false;
    },
  };
}

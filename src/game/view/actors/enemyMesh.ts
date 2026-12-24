/**
 * Hard-surface sci-fi chassis of enemies and outpost units: rigid plates that follow the bones of
 * the figure's hidden skinned mesh. All its geometries are one drawing (figureBatches.ts), which serves
 * every figure on screen.
 */
import * as THREE from 'three/webgpu';
import { NEVER_DRAWN } from '../../../engine/warmup';
import type { EnemyKind } from '../../../sim/level';
import type { CharacterRig } from './character';
import type { FigureBatches, FigurePart } from './figureBatches';
import type { Finish } from './finish';

export interface SciFiChassis {
  /** What to draw for this figure, see FigureBatches. */
  readonly parts: readonly FigurePart[];
  dispose(): void;
}

/** A bone by its name without the dot: the glTF loader turns 'upperleg.l' into 'upperlegl'. */
const boneOf = (rig: CharacterRig, name: string) =>
  rig.bones.find((b) => b.name.toLowerCase().replaceAll('.', '') === name) ?? null;

const DEFAULT_PALETTE = { body: 0x15181e, plate: 0x2a303a, optic: 0xff2442, bulk: 1.0 };
const ARCHETYPE_PALETTE: Record<string, typeof DEFAULT_PALETTE> = {
  standin: { body: 0x15181e, plate: 0x2a303a, optic: 0xff2442, bulk: 1.0 },
  runner: { body: 0x111318, plate: 0x202630, optic: 0x18e0d0, bulk: 0.84 },
  enforcer: { body: 0x181c24, plate: 0x3a4250, optic: 0xff8a1f, bulk: 1.24 },
  heretic: { body: 0x16121c, plate: 0x2e2438, optic: 0xd926ff, bulk: 1.04 },
  understudy: { body: 0x0b0d12, plate: 0xd0d4dc, optic: 0xff2442, bulk: 1.38 },
  cast: { body: 0x1c2028, plate: 0x454e5c, optic: 0x18e0d0, bulk: 1.02 },
};

/** Three finishes for all archetypes: numbers for jointedBatch.ts, the archetype colour comes per part. */
export function createFinishes(): Record<Finish, THREE.MeshStandardNodeMaterial> {
  const dark = new THREE.MeshStandardNodeMaterial({ roughness: 0.48, metalness: 0.62 });
  const plate = new THREE.MeshStandardNodeMaterial({ roughness: 0.28, metalness: 0.78 });
  const optic = new THREE.MeshStandardNodeMaterial({ color: 0x050507, roughness: 0.1, metalness: 0.1 });
  dark.name = 'chassis_dark';
  plate.name = 'chassis_plate';
  return { dark, plate, optic };
}

interface SharedGeos {
  helm: THREE.BufferGeometry;
  visor: THREE.BufferGeometry;
  torso: THREE.BufferGeometry;
  breast: THREE.BufferGeometry;
  waist: THREE.BufferGeometry;
  pelvis: THREE.BufferGeometry;
  upperArm: THREE.BufferGeometry;
  forearm: THREE.BufferGeometry;
  thigh: THREE.BufferGeometry;
  shin: THREE.BufferGeometry;
  boot: THREE.BufferGeometry;
  /** Role-distinct silhouette attachments (zero per-enemy allocations). */
  enforcerPauldron: THREE.BufferGeometry;
  hereticCrest: THREE.BufferGeometry;
  runnerCowl: THREE.BufferGeometry;
  bossCrown: THREE.BufferGeometry;
}

/** A block with its sole on the floor whose top slopes down to the toes. */
function createBoot(): THREE.BufferGeometry {
  const boot = new THREE.BoxGeometry(0.13, 0.14, 0.27).translate(0, 0.07, 0.045);
  const at = boot.getAttribute('position');
  for (let i = 0; i < at.count; i++) if (at.getY(i) > 0.1 && at.getZ(i) > 0.1) at.setY(i, 0.06);
  boot.computeVertexNormals();
  return boot;
}

function createGeos(): SharedGeos {
  return {
    helm: new THREE.OctahedronGeometry(0.19, 1),
    visor: new THREE.BoxGeometry(0.26, 0.045, 0.1),
    torso: new THREE.CylinderGeometry(0.24, 0.18, 0.44, 6),
    breast: new THREE.BoxGeometry(0.38, 0.26, 0.24),
    waist: new THREE.CylinderGeometry(0.17, 0.14, 0.42, 6),
    pelvis: new THREE.CylinderGeometry(0.18, 0.16, 0.22, 6),
    upperArm: new THREE.CylinderGeometry(0.07, 0.052, 0.28, 5),
    forearm: new THREE.CylinderGeometry(0.046, 0.062, 0.34, 5),
    thigh: new THREE.CylinderGeometry(0.096, 0.07, 0.28, 5),
    shin: new THREE.CylinderGeometry(0.084, 0.052, 0.25, 5),
    boot: createBoot(),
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
  waist: { finish: 'dark' },
  pelvis: { finish: 'dark' },
  upperArm: { finish: 'dark', perFigure: 2 },
  forearm: { finish: 'plate', perFigure: 2 },
  thigh: { finish: 'dark', perFigure: 2 },
  shin: { finish: 'plate', perFigure: 2 },
  boot: { finish: 'dark', perFigure: 2 },
  enforcerPauldron: { finish: 'plate', shadow: true },
  hereticCrest: { finish: 'optic' },
  runnerCowl: { finish: 'dark' },
  bossCrown: { finish: 'optic' },
};

/**
 * Limbs in the standing pose of the shared skeleton with the arms spread: bone, middle of the part on the
 * left side in skeleton units, turn about z. Each part hangs on the bone that moves it, so knees and
 * elbows bend and the boot keeps the floor. x is mirrored on the right.
 */
const ALONG_ARM = Math.PI / 2;
const LIMBS: readonly [keyof SharedGeos, string, readonly [number, number, number], number][] = [
  ['upperArm', 'upperarm', [0.33, 1.107, 0], ALONG_ARM],
  ['forearm', 'lowerarm', [0.6, 1.107, -0.007], ALONG_ARM],
  ['thigh', 'upperleg', [0.171, 0.4, 0.004], 0],
  ['shin', 'lowerleg', [0.171, 0.22, -0.006], 0],
  ['boot', 'foot', [0.171, 0, 0], 0],
];

/** Adds the chassis for up to `figures` figures. Returns its disposer. */
export function addChassisBatches(batches: FigureBatches, figures: number): () => void {
  const geos = createGeos();
  const finishes = createFinishes();
  const joints = (Object.keys(PARTS) as (keyof SharedGeos)[]).map((key) => {
    const { finish, shadow, perFigure } = PARTS[key];
    return { key, geometry: geos[key], finish, copies: perFigure ?? 1, castShadow: shadow ?? false };
  });
  batches.addFigure({ key: 'chassis', joints, finishes, figures });
  return () => {
    for (const g of Object.values(geos)) g.dispose();
    for (const m of Object.values(finishes)) m.dispose();
  };
}

const FORWARD = new THREE.Vector3(0, 0, 1);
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

  const head = boneOf(rig, 'head');
  const chest = boneOf(rig, 'chest');
  const hips = boneOf(rig, 'hips');

  mount(head, 'helm', [0, 0.17, 0], [0.92 * b, 1.08 * b, 1.05 * b]);
  mount(head, 'visor', [0, 0.17, 0.14 * b], [b, b, b]);
  // Role-distinct top-down silhouette markers.
  if (kind === 'runner') mount(head, 'runnerCowl', [0, 0.24, -0.14 * b], [1, 1, 1], -Math.PI * 0.38);
  else if (kind === 'heretic') mount(head, 'hereticCrest', [0, 0.44 * b, -0.02], [1, 1, 1]);
  else if (kind === 'understudy') mount(head, 'bossCrown', [0, 0.36 * b, 0], [1, 1, 1], Math.PI * 0.5);

  mount(chest, 'torso', [0, 0.06, 0], [1.12 * b, 1, 0.78 * b]);
  mount(chest, 'breast', [0, 0.12, 0.05], [b, 1, b]);
  if (kind === 'enforcer' || kind === 'understudy') mount(chest, 'enforcerPauldron', [0, 0.16, 0], [b, b, b]);

  // From the pelvis up into the torso, so that the body stays closed when it bends.
  mount(boneOf(rig, 'spine'), 'waist', [0, 0.1, 0], [b, 1, b]);
  mount(hips, 'pelvis', [0, 0, 0], [b, 1, b]);
  for (const [key, name, [x, y, z], turn] of LIMBS)
    for (const side of [1, -1]) {
      const bone = boneOf(rig, `${name}${side > 0 ? 'l' : 'r'}`);
      if (!bone) continue;
      const wide = key === 'boot' ? Math.sqrt(b) : b;
      const local = new THREE.Matrix4()
        .compose(
          new THREE.Vector3(x * side, y, z),
          new THREE.Quaternion().setFromAxisAngle(FORWARD, turn * side),
          new THREE.Vector3(wide, 1, wide),
        )
        .premultiply(rig.mesh.skeleton.boneInverses[rig.bones.indexOf(bone)] as THREE.Matrix4);
      parts.push({ key, node: bone, local, color: colors[PARTS[key].finish] });
    }

  return {
    parts,
    dispose() {
      rig.mesh.visible = true;
      rig.mesh.userData[NEVER_DRAWN] = false;
    },
  };
}

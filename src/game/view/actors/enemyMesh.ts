/**
 * Hard-surface sci-fi chassis of enemies and outpost units: rigid plates that follow the bones of
 * the figure's hidden skinned mesh, which must be a lean one (leanRig.ts). All its geometries are one drawing (figureBatches.ts), which serves
 * every figure on screen.
 */
import * as THREE from 'three/webgpu';
import type { EnemyKind } from '../../../sim/level';
import type { CharacterRig } from './character';
import { uniforms } from './crew';
import type { FigureBatches, FigurePart } from './figureBatches';
import type { Finish } from './finish';
import { castModel } from './foundry';
import { applyLook, type KitLook, liftColor } from './kits/look';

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
  heretic: { body: 0x16121c, plate: 0x2e2438, optic: 0xb088ff, bulk: 1.04 },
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

function createGeos(compact: boolean): SharedGeos {
  return Object.fromEntries(
    Object.keys(PARTS).map((key) => [key, castModel(`${compact ? 'small' : 'frame'}_${key}`)]),
  ) as unknown as SharedGeos;
}

/** Which finish each part wears, whether it casts a shadow, and how many of it a figure has. */
const PARTS: Record<keyof SharedGeos, { finish: Finish; shadow?: boolean; perFigure?: number }> = {
  helm: { finish: 'plate', shadow: true },
  visor: { finish: 'optic' },
  torso: { finish: 'dark', shadow: true },
  breast: { finish: 'plate' },
  waist: { finish: 'dark', perFigure: 2 },
  pelvis: { finish: 'dark' },
  upperArm: { finish: 'dark', perFigure: 2 },
  forearm: { finish: 'plate', perFigure: 2 },
  thigh: { finish: 'dark', perFigure: 2 },
  shin: { finish: 'plate', perFigure: 2 },
  boot: { finish: 'dark', perFigure: 2 },
  enforcerPauldron: { finish: 'plate', shadow: true },
  hereticCrest: { finish: 'plate' },
  runnerCowl: { finish: 'dark' },
  bossCrown: { finish: 'plate' },
};

/**
 * Limbs in the standing pose of the lean skeleton (leanRig.ts) with the arms spread: bone, middle of the part
 * on the left side in skeleton units, turn about z, stretch across and along. Each part hangs on the bone that
 * moves it, so knees and elbows bend and the boot keeps the floor. x is mirrored on the right.
 */
const ALONG_ARM = Math.PI / 2;
const LIMBS: readonly [
  keyof SharedGeos,
  string,
  readonly [number, number, number],
  number,
  number,
  number,
][] = [
  ['upperArm', 'upperarm', [0.38, 1.7, -0.006], ALONG_ARM, 0.78, 1.15],
  ['forearm', 'lowerarm', [0.71, 1.7, -0.007], ALONG_ARM, 0.74, 0.98],
  ['thigh', 'upperleg', [0.108, 0.83, 0.006], 0, 0.82, 1.52],
  ['shin', 'lowerleg', [0.114, 0.355, -0.002], 0, 0.78, 1.66],
  ['boot', 'foot', [0.115, 0, 0], 0, 0.78, 1],
];

export interface ChassisBatches {
  /** The finish of the Zone, as on the kits: polished metal has nothing to mirror in a dark one and turns black. */
  wear(look: KitLook): void;
  dispose(): void;
}

/** Adds the chassis for up to `figures` figures. */
export function addChassisBatches(batches: FigureBatches, figures: number, compact = false): ChassisBatches {
  const geos = createGeos(compact);
  const crowdGeos = compact ? null : createGeos(true);
  const finishes = createFinishes();
  const joints = (Object.keys(PARTS) as (keyof SharedGeos)[]).map((key) => {
    const { finish, shadow, perFigure } = PARTS[key];
    return {
      key,
      geometry: geos[key],
      crowdGeometry: crowdGeos?.[key],
      finish,
      copies: perFigure ?? 1,
      castShadow: shadow ?? false,
    };
  });
  batches.addFigure({ key: 'chassis', joints, finishes, figures });
  return {
    wear: (look) => applyLook(finishes, look),
    dispose() {
      for (const g of Object.values(geos)) g.dispose();
      if (crowdGeos) for (const g of Object.values(crowdGeos)) g.dispose();
      for (const m of Object.values(finishes)) m.dispose();
    },
  };
}

const FORWARD = new THREE.Vector3(0, 0, 1);
const paletteColors = new Map<string, Record<Finish, THREE.Color>>();
function colorsOf(kind: string, pal: { body: number; plate: number; optic: number }, look: KitLook) {
  const key = `${kind}:${look}`;
  let c = paletteColors.get(key);
  if (!c) {
    c = {
      dark: liftColor(new THREE.Color(pal.body), 'dark', look),
      plate: liftColor(new THREE.Color(pal.plate), 'plate', look),
      optic: new THREE.Color(pal.optic),
    };
    paletteColors.set(key, c);
  }
  return c;
}

/** Describes the chassis that is drawn on the bones of a rig. */
export function attachSciFiChassis(
  rig: CharacterRig,
  kind: EnemyKind | 'cast',
  look: KitLook,
  crew?: number,
): SciFiChassis {
  const pal = (crew === undefined ? undefined : uniforms[crew]) ?? ARCHETYPE_PALETTE[kind] ?? DEFAULT_PALETTE;
  const colors = colorsOf(crew === undefined ? kind : `crew${crew}`, pal, look);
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

  mount(head, 'helm', [0, 0.22, 0], [0.7 * b, 0.93, 0.78 * b]);
  mount(head, 'visor', [0, 0.22, 0.105 * b], [0.72 * b, 0.8, 0.8 * b]);
  if (crew === 0) mount(head, 'runnerCowl', [0, 0.27, -0.09], [0.68, 0.5, 0.68], -1.25);
  if (crew === 1) mount(chest, 'enforcerPauldron', [0, 0.22, 0], [0.95, 0.7, 0.95]);
  if (crew === 2) mount(head, 'hereticCrest', [0, 0.36, -0.03], [0.5, 0.36, 0.63]);
  if (crew === 3) mount(head, 'runnerCowl', [0, 0.25, -0.065], [0.98, 0.82, 0.8], -0.8);
  if (crew === 4) mount(chest, 'enforcerPauldron', [0, 0.17, -0.16], [0.7, 1.22, 0.5], Math.PI);
  // Role-distinct top-down silhouette markers.
  if (kind === 'runner') mount(head, 'runnerCowl', [0, 0.26, -0.12 * b], [0.8, 0.8, 0.8], -Math.PI * 0.38);
  else if (kind === 'heretic') mount(head, 'hereticCrest', [0, 0.42 * b, -0.02], [0.8, 0.8, 0.8]);
  else if (kind === 'understudy') mount(head, 'bossCrown', [0, 0.32 * b, 0], [1, 1, 1], Math.PI * 0.5);

  mount(chest, 'torso', [0, 0.13, 0], [0.84 * b, 0.95, 0.62 * b]);
  mount(chest, 'breast', [0, 0.17, 0.02], [0.8 * b, 1, 0.8 * b]);
  if (kind === 'enforcer' || kind === 'understudy') mount(chest, 'enforcerPauldron', [0, 0.24, 0], [b, b, b]);

  // From the pelvis up into the torso, so that the body stays closed when it bends.
  mount(boneOf(rig, 'spine'), 'waist', [0, 0.07, 0], [0.76 * b, 0.86, 0.76 * b]);
  // The same ribbed column, thinner, is the neck.
  mount(head, 'waist', [0, 0.02, -0.01], [0.36 * b, 0.62, 0.4 * b]);
  mount(hips, 'pelvis', [0, 0, 0], [0.78 * b, 1, 0.82 * b]);
  for (const [key, name, [x, y, z], turn, across, along] of LIMBS)
    for (const side of [1, -1]) {
      const bone = boneOf(rig, `${name}${side > 0 ? 'l' : 'r'}`);
      if (!bone) continue;
      const wide = across * (key === 'boot' ? Math.sqrt(b) : b);
      const local = new THREE.Matrix4()
        .compose(
          new THREE.Vector3(x * side, y, z),
          new THREE.Quaternion().setFromAxisAngle(FORWARD, turn * side),
          new THREE.Vector3(wide, along, wide),
        )
        .premultiply(rig.mesh.skeleton.boneInverses[rig.bones.indexOf(bone)] as THREE.Matrix4);
      parts.push({ key, node: bone, local, color: colors[PARTS[key].finish] });
    }

  return {
    parts,
    dispose() {},
  };
}

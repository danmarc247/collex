/**
 * The bodies of the walking crew, read once from their files (`crew_*.glb`, scripts/forge-people.mjs) and cut
 * where the limbs turn: hips, knees and shoulders.
 */
import * as THREE from 'three/webgpu';
import { HUB_CREW_IDS, type HubCrewId } from '../../../../sim/npc/crewCast';
import { loadPerson, type PersonFile } from '../people/personFile';
import { PIECE } from '../pieceSurface';

/** Joints of each piece, in the order in which `stride` moves them. The first piece takes all others. */
const PIECES: readonly (readonly string[])[] = [
  [],
  ['Leg_R'],
  ['UpLeg_R'],
  ['Leg_L'],
  ['UpLeg_L'],
  ['Arm_R', 'ForeArm_R'],
  ['Arm_L', 'ForeArm_L'],
];
export const CREW_PIECES = PIECES.length;

/** Heights in metres at which the limbs turn. */
export interface CrewPivots {
  readonly shoulder: number;
  readonly hip: number;
  readonly knee: number;
}

export interface CrewBody {
  readonly pieces: readonly THREE.BufferGeometry[];
  readonly pivots: CrewPivots;
}

const LAYOUT = ['position', 'normal', PIECE.color, PIECE.finish] as const;

/** The triangles whose corners hang on one of `joints`, with corners of their own. */
function pieceOf(source: THREE.BufferGeometry, belongs: (joint: number) => boolean): THREE.BufferGeometry {
  const joint = source.getAttribute('skinIndex');
  const index = source.index;
  if (!index) throw new Error('A person needs an index');
  const corners: number[] = [];
  const faces: number[] = [];
  const known = new Map<number, number>();
  for (let i = 0; i < index.count; i++) {
    if (!belongs(joint.getX(index.getX(i - (i % 3))))) continue;
    const corner = index.getX(i);
    let at = known.get(corner);
    if (at === undefined) {
      at = corners.push(corner) - 1;
      known.set(corner, at);
    }
    faces.push(at);
  }
  const out = new THREE.BufferGeometry();
  out.setIndex(faces);
  for (const name of LAYOUT) {
    const from = source.getAttribute(name);
    const to = new Float32Array(corners.length * 3);
    corners.forEach((corner, i) => {
      for (let k = 0; k < 3; k++) to[i * 3 + k] = from.getComponent(corner, k);
    });
    out.setAttribute(name, new THREE.BufferAttribute(to, 3));
  }
  return out;
}

function cut({ geometry, joints }: PersonFile): CrewBody {
  const jointsOf = PIECES.map((names) => new Set(names.map((n) => joints.findIndex((j) => j.name === n))));
  const limbs = new Set(jointsOf.flatMap((set) => [...set]));
  const height = (name: string) => joints.find((j) => j.name === name)?.at.y ?? 0;
  const pieces = jointsOf.map((set, i) =>
    pieceOf(geometry, (joint) => (i ? set.has(joint) : !limbs.has(joint))),
  );
  geometry.dispose();
  return {
    pieces,
    pivots: { shoulder: height('Arm_L'), hip: height('UpLeg_L'), knee: height('Leg_L') },
  };
}

/** Numbers in memory only: what is drawn is merged from them (cache.ts, view.ts). */
let bodies: Readonly<Record<HubCrewId, CrewBody>> | null = null;
let loading: Promise<void> | null = null;

/** Reads the files. Before that nobody of the crew can be built. A failed read is tried again. */
export function loadHubCrew(): Promise<void> {
  loading ??= Promise.all(HUB_CREW_IDS.map(async (id) => [id, cut(await loadPerson(`crew_${id}`))] as const))
    .then((read) => {
      bodies = Object.fromEntries(read) as Record<HubCrewId, CrewBody>;
    })
    .catch((error: unknown) => {
      loading = null;
      throw error;
    });
  return loading;
}

export function crewBody(id: HubCrewId): CrewBody {
  if (!bodies) throw new Error('loadHubCrew() has not finished');
  return bodies[id];
}

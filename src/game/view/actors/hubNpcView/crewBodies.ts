/**
 * The bodies of the walking crew, read once from their files (`crew_*.glb`, scripts/forge-people.mjs) and cut
 * where they turn: hips, knees, shoulders, elbows, the neck, and the gear that hangs from the suit.
 */
import * as THREE from 'three/webgpu';
import { HUB_CREW_IDS, type HubCrewId } from '../../../../sim/npc/crewCast';
import { loadPerson, type PersonArm, type PersonFile } from '../people/personFile';
import { PIECE } from '../pieceSurface';
import { LAYERS } from '../skin/library';
import type { FigureSkin } from '../skin/maps';
import { SKIN } from '../skin/surface';
import { crewFile, loadCrewSkin } from './crewMaps';

/** Joints of each piece, in the order in which `stride` moves them. The first piece takes all others. */
const PIECES: readonly (readonly string[])[] = [
  [],
  ['Leg_R'],
  ['UpLeg_R'],
  ['Leg_L'],
  ['UpLeg_L'],
  ['Arm_R'],
  ['Arm_L'],
  ['ForeArm_R'],
  ['ForeArm_L'],
  ['Head'],
  ['Gear'],
];
export const CREW_PIECES = PIECES.length;

/** Where a person turns, in metres: heights of the leg joints, both arms as built, top of the neck, hook of the gear. */
export interface CrewPivots {
  readonly hip: number;
  readonly knee: number;
  readonly right: PersonArm;
  readonly left: PersonArm;
  readonly neck: THREE.Vector3;
  readonly gear: THREE.Vector3;
}

export interface CrewBody {
  readonly pieces: readonly THREE.BufferGeometry[];
  /** The same pieces for people far from the player. */
  readonly far: readonly THREE.BufferGeometry[];
  readonly pivots: CrewPivots;
}

const LAYOUT = ['position', 'normal', PIECE.color, PIECE.finish] as const;

/** Turn of the grain where a piece has none: so small that it stays on one texel of the library. */
const STILL = 1e-4;

/**
 * The triangles whose corners hang on one of `joints`, with corners of their own. `sheet` is the layer of the
 * person on the maps, or null without maps. The far version has no place on them and reads their first texel.
 */
function pieceOf(
  source: THREE.BufferGeometry,
  belongs: (joint: number) => boolean,
  sheet: number | null,
): THREE.BufferGeometry {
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
  if (sheet === null) return out;
  const [place, skin] = [source.getAttribute('uv'), source.getAttribute(SKIN)];
  const uv = new Float32Array(corners.length * 2);
  const about = new Float32Array(corners.length * 3);
  corners.forEach((corner, i) => {
    if (place) uv.set([place.getX(corner), place.getY(corner)], i * 2);
    const own = skin ? Math.round(skin.getX(corner)) : LAYERS.indexOf('painted');
    // A lamp has no grain, and the direction of nothing is no number.
    const [x, y] = skin ? [skin.getY(corner), skin.getZ(corner)] : [0, 0];
    about.set([sheet * LAYERS.length + own, x || y ? x : STILL, y], i * 3);
  });
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute(SKIN, new THREE.BufferAttribute(about, 3));
  return out;
}

function cut({ geometry, joints, arms }: PersonFile, sheet: number | null): Omit<CrewBody, 'far'> {
  const jointsOf = PIECES.map((names) => new Set(names.map((n) => joints.findIndex((j) => j.name === n))));
  const limbs = new Set(jointsOf.flatMap((set) => [...set]));
  const place = (name: string) => {
    const joint = joints.find((j) => j.name === name);
    if (!joint) throw new Error(`A person needs the joint ${name}`);
    return joint.at;
  };
  const pieces = jointsOf.map((set, i) =>
    pieceOf(geometry, (joint) => (i ? set.has(joint) : !limbs.has(joint)), sheet),
  );
  geometry.dispose();
  return {
    pieces,
    pivots: {
      hip: place('UpLeg_L').y,
      knee: place('Leg_L').y,
      right: arms.right,
      left: arms.left,
      neck: place('Head'),
      gear: place('Gear'),
    },
  };
}

interface Crew {
  readonly bodies: Readonly<Record<HubCrewId, CrewBody>>;
  readonly skin: FigureSkin | null;
}

async function read(detail: boolean): Promise<Crew> {
  const skin = detail
    ? await loadCrewSkin().catch((error: unknown) => {
        console.warn('The maps of the crew did not load, it is drawn without', error);
        return null;
      })
    : null;
  const bodies = await Promise.all(
    HUB_CREW_IDS.map(async (id, i) => {
      const sheet = skin ? i : null;
      const [far, near] = await Promise.all(
        (detail ? [true, false] : [true]).map(async (v) => cut(await loadPerson(crewFile(id, v)), sheet)),
      );
      if (!far) throw new Error(`crew_${id} has no body`);
      return [id, { ...(near ?? far), far: far.pieces }] as const;
    }),
  );
  return { bodies: Object.fromEntries(bodies) as Record<HubCrewId, CrewBody>, skin };
}

/** Numbers in memory only: what is drawn is merged from them (cache.ts, view.ts). */
let crew: Crew | null = null;
let loading: { readonly detail: boolean; readonly done: Promise<void> } | null = null;

/**
 * Reads the files. Before that nobody of the crew can be built. A failed read is tried again. Without `detail`
 * everybody has the far version, without maps.
 */
export function loadHubCrew(detail = true): Promise<void> {
  if (loading?.detail === detail) return loading.done;
  const mine = {
    detail,
    done: read(detail).then(
      (made) => {
        // Another tier was asked for in the meantime.
        if (loading === mine) crew = made;
        else made.skin?.dispose();
      },
      (error: unknown) => {
        if (loading === mine) loading = null;
        throw error;
      },
    ),
  };
  loading = mine;
  return mine.done;
}

function loaded(): Crew {
  if (!crew) throw new Error('loadHubCrew() has not finished');
  return crew;
}

export const crewBody = (id: HubCrewId): CrewBody => loaded().bodies[id];

/** The maps of all bodies, or null when the tier has none. */
export const crewSkin = (): FigureSkin | null => loaded().skin;

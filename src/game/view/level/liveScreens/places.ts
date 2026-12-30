/** The faces of the terminals, in front of the bars and lamps the fixtures show without live text. */
import * as THREE from 'three/webgpu';
import type { Level, LevelLight } from '../../../../sim/level';
import { type Cell, cellOf, FACTS } from './sheet';

/** Metres in the space of the fixture: the plate of the model, proud of its raised lamp bars (`z = 0.1925`). */
const FACES = {
  sign: { half: 0.665, low: 1.885, high: 2.795, ahead: 0.197 },
  crt: { half: 0.3, low: 2.02, high: 2.4, ahead: 0.244 },
} as const;
type TerminalKind = keyof typeof FACES;

export interface ScreenPlace {
  readonly kind: TerminalKind;
  /** Which of the facts it shows. */
  readonly fact: number;
  readonly x: number;
  readonly z: number;
  readonly turn: number;
}

const isTerminal = (l: LevelLight): l is LevelLight & { kind: TerminalKind } => l.kind in FACES;

export function screenPlaces(level: Pick<Level, 'theme' | 'lights'>): ScreenPlace[] {
  if (level.theme !== 'hub') return [];
  return level.lights.filter(isTerminal).map((l, i) => ({
    kind: l.kind,
    fact: i % FACTS,
    x: l.x,
    z: l.z,
    turn: (l.rot * Math.PI) / 2,
  }));
}

/** One quad per terminal. `uv` is the place on the sheet, `aFace` the place on the glass, `aSeed` tells them apart. */
export function buildFaces(places: readonly ScreenPlace[]): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const face: number[] = [];
  const seed: number[] = [];
  const index: number[] = [];
  places.forEach((place, k) => {
    const { half, low, high, ahead } = FACES[place.kind];
    const cell: Cell = cellOf(place.kind, place.fact);
    const sin = Math.sin(place.turn);
    const cos = Math.cos(place.turn);
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ] as const) {
      const across = (u * 2 - 1) * half;
      position.push(
        place.x + cos * across + sin * ahead,
        low + (high - low) * v,
        place.z - sin * across + cos * ahead,
      );
      normal.push(sin, 0, cos);
      uv.push(cell.u + cell.w * u, cell.v + cell.h * v);
      face.push(u, v);
      seed.push(k + 1);
    }
    index.push(...[0, 1, 2, 0, 2, 3].map((i) => k * 4 + i));
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 2));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

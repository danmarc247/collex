import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { chromaOf } from '../../../../src/game/view/level/harmony/colour';
import type { Piece } from '../../../../src/game/view/level/props/breakup/piece';
import { BREAKABLE, type Cut, fileCuts, kitCuts } from '../../fixtures/breakupPieces';

const cuts = [...kitCuts(), ...(await fileCuts())];
const count = (p: Piece) => p.geometry.getAttribute('position').count / 3;

/** Metres that torn sheets may stand off the outline. */
const LOOSE = 0.24;

function boxAtHome(pieces: readonly Piece[]): THREE.Box3 {
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (const p of pieces) {
    const at = p.geometry.getAttribute('position');
    for (let i = 0; i < at.count; i++)
      box.expandByPoint(v.fromBufferAttribute(at, i).applyQuaternion(p.turn).add(p.home));
  }
  return box;
}

/** Whether every edge is met by its counterpart. Models may leave out faces nobody sees. */
function closed({ geometry }: Piece): boolean {
  const at = geometry.getAttribute('position');
  const name = (i: number) => [at.getX(i), at.getY(i), at.getZ(i)].map((v) => Math.round(v * 2000)).join();
  const open = new Map<string, number>();
  for (let i = 0; i < at.count; i++) {
    const [a, b] = [name(i), name(i % 3 === 2 ? i - 2 : i + 1)];
    if (open.get(`${b}|${a}`)) open.set(`${b}|${a}`, (open.get(`${b}|${a}`) ?? 0) - 1);
    else open.set(`${a}|${b}`, (open.get(`${a}|${b}`) ?? 0) + 1);
  }
  return [...open.values()].every((n) => n === 0);
}

/** Six times the volume of a closed shape: negative when its faces look inward. */
function signedVolume({ geometry }: Piece): number {
  const at = geometry.getAttribute('position');
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  let sum = 0;
  for (let i = 0; i < at.count; i += 3) {
    a.fromBufferAttribute(at, i);
    b.fromBufferAttribute(at, i + 1);
    c.fromBufferAttribute(at, i + 2);
    sum += a.dot(b.cross(c));
  }
  return sum;
}

/** Six times the volume of its box. Simplified coils cross themselves a little. */
const boxVolume = ({ half }: Piece): number => 48 * half.x * half.y * half.z;

const strongest = (g: THREE.BufferGeometry): number => {
  const colour = g.getAttribute('color');
  const c = new THREE.Color();
  let most = 0;
  for (let i = 0; i < colour.count; i++) most = Math.max(most, chromaOf(c.fromBufferAttribute(colour, i)));
  return most;
};

const wrong = (check: (cut: Cut) => string | false): string[] =>
  cuts.flatMap((cut) => {
    const said = check(cut);
    return said ? [`${cut.name}: ${said}`] : [];
  });

// Scenario: Pieces belong to their kind
describe('pieces of broken furniture', () => {
  test('every breakable kind is cut in every model it has', () => {
    expect(new Set(cuts.map((c) => c.kind))).toEqual(new Set(BREAKABLE));
    expect(cuts.length).toBeGreaterThan(BREAKABLE.length * 8);
  });

  test('there are 5 to 10 pieces and a few chips, fewer on low tiers', () => {
    const said = wrong(({ pieces, few }) => {
      const [large, chips] = [pieces.filter((p) => !p.chip).length, pieces.filter((p) => p.chip).length];
      const [least, bits] = [few.filter((p) => !p.chip).length, few.filter((p) => p.chip).length];
      return (
        (large < 5 || large > 10 || chips > 3 || least < 3 || least > 5 || bits > 1) &&
        `${large}+${chips}, ${least}+${bits}`
      );
    });
    expect(said).toEqual([]);
  });

  test('no piece has more than 130 triangles', () => {
    expect(wrong(({ pieces }) => Math.max(...pieces.map(count)) > 130 && `${pieces.map(count)}`)).toEqual([]);
  });

  test('together they fill the outline of the model and hardly leave it', () => {
    const said = wrong(({ model, pieces }) => {
      model.computeBoundingBox();
      const outline = model.boundingBox as THREE.Box3;
      const box = boxAtHome(pieces.filter((p) => !p.chip));
      const inside = outline.clone().expandByScalar(LOOSE).containsBox(box);
      const [a, b] = [outline.getSize(new THREE.Vector3()), box.getSize(new THREE.Vector3())];
      const share = Math.min(b.x / a.x, b.y / a.y, b.z / a.z);
      return (!inside || share < 0.6) && `inside ${inside}, share ${share.toFixed(2)}`;
    });
    expect(said).toEqual([]);
  });

  test('they bring no colour the model lacks, and nothing glows', () => {
    const said = wrong(({ model, pieces }) => {
      const most = strongest(model);
      const loud = Math.max(...pieces.map((p) => strongest(p.geometry)));
      const lit = pieces.some(({ geometry }) => {
        const surf = geometry.getAttribute('aSurf');
        for (let i = 0; i < surf.count; i++) if (surf.getX(i) !== 0) return true;
        return false;
      });
      return (
        (loud > most + 0.02 || lit) && `chroma ${loud.toFixed(3)} against ${most.toFixed(3)}, lit ${lit}`
      );
    });
    expect(said).toEqual([]);
  });

  test('faces look outward', () => {
    const said = wrong(({ pieces }) => {
      const turned = pieces.flatMap((p, i) =>
        closed(p) && signedVolume(p) < -0.02 * boxVolume(p)
          ? [`${i}${p.chip ? 'c' : ''} ${signedVolume(p).toExponential(1)}`]
          : [],
      );
      return turned.length > 0 && turned.join();
    });
    expect(said).toEqual([]);
  });

  test('the same model and seed give the same pieces', () => {
    const [a, b] = [kitCuts(['crate']), kitCuts(['crate'])];
    const places = (c: Cut[]) =>
      c.map((x) => x.pieces.map((p) => [...p.geometry.getAttribute('position').array]));
    expect(places(a)).toEqual(places(b));
  });
});

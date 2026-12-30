/** openspec: impossible-arsenal. The finished weapons seen from the side at the size of the game, laid over each other. */
import { expect, test } from 'vitest';
import { modelReader } from '../../../scripts/asset-lint.mjs';
import { READY } from '../../../src/game/contracts/impossibleArsenal';

/** Metres per picture point: at the usual distance of the camera one metre is about 45 points. */
const POINT = 1 / 45;
const SIZE = 90;
/** Of the area both cover together, at most this part may be the same. */
const MOST_SHARED = 0.8;

/** Filled outline around the palm, all weapons upright: guns point up like poles. */
async function outline(id: string): Promise<Uint8Array> {
  const root = (await (await modelReader()).read(`public/assets/arsenal/${id}.glb`)).getRoot();
  const piece = root.listMeshes()[0]?.listPrimitives()[0];
  const at = piece?.getAttribute('POSITION');
  const corners = piece?.getIndices()?.getArray();
  const bind = root.listSkins()[0]?.getInverseBindMatrices()?.getElement(0, []);
  if (!at || !corners || !bind) throw Error(`${id}: no mesh with bones`);
  const gun = id.startsWith('rifle') || id.startsWith('shotgun');
  const seen = (n: number): [number, number] => {
    const p = at.getElement(n, []);
    const [x, y] = [0, 1].map((k) => Number(p[k]) * Number(bind[k * 5]) + Number(bind[12 + k])) as [
      number,
      number,
    ];
    const [across, up] = gun ? [-y, x] : [x, y];
    return [SIZE / 2 + across / POINT, 20 + up / POINT];
  };
  const mask = new Uint8Array(SIZE * SIZE);
  for (let i = 0; i < corners.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => seen(Number(corners[i + k]))) as [number, number][];
    if (!a || !b || !c) continue;
    const side = (p: number[], q: number[], u: number, v: number) =>
      (Number(q[0]) - Number(p[0])) * (v - Number(p[1])) - (Number(q[1]) - Number(p[1])) * (u - Number(p[0]));
    const span = (k: 0 | 1) => [
      Math.max(0, Math.floor(Math.min(a[k], b[k], c[k]))),
      Math.min(SIZE - 1, Math.ceil(Math.max(a[k], b[k], c[k]))),
    ];
    const [u0 = 0, u1 = 0] = span(0);
    const [v0 = 0, v1 = 0] = span(1);
    for (let v = v0; v <= v1; v++)
      for (let u = u0; u <= u1; u++) {
        const s = [side(a, b, u, v), side(b, c, u, v), side(c, a, u, v)];
        if (s.every((n) => n >= 0) || s.every((n) => n <= 0)) mask[v * SIZE + u] = 1;
      }
  }
  return mask;
}

// Scenario: Unique outlines
test('no two finished weapons have the same outline', async () => {
  const ids = [...READY];
  const masks = await Promise.all(ids.map(outline));
  const shared: [string, number][] = [];
  masks.forEach((a, i) => {
    expect(
      a.reduce((n, v) => n + v, 0),
      `${ids[i]} is empty`,
    ).toBeGreaterThan(100);
    masks.slice(i + 1).forEach((b, k) => {
      let [both, any] = [0, 0];
      a.forEach((v, n) => {
        both += v & Number(b[n]);
        any += v | Number(b[n]);
      });
      shared.push([`${ids[i]} / ${ids[i + 1 + k]}`, Math.round((both / any) * 100) / 100]);
    });
  });
  shared.sort((p, q) => q[1] - p[1]);
  expect(shared.filter(([, part]) => part > MOST_SHARED)).toEqual([]);
});

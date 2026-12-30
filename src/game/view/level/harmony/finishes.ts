/**
 * Puts a model into the material palette of its Zone. The Blender sets carry colour, roughness and metal per
 * vertex, and each finish has its own pair of roughness and metal. So the finishes of a model can be told apart,
 * sorted by area and given a part of the palette. The shade baked into each finish stays: it holds the grime and
 * the joints. Runs once when a level is built; no file is stored twice and nothing is added to a draw call.
 */
import * as THREE from 'three/webgpu';
import { DETAIL, FX } from '../kit/partKit';
import { chromaOf, lightnessOf } from './colour';
import { ZONE_PALETTES, type ZonePalette } from './zonePalettes';

/** Colours that mean something and are the same in every Zone. */
export const SIGNAL = { explosive: 0xc4182f } as const;

/** `housing` keeps the head of a lamp dark; its stand is metal or painted. `explosive` keeps the body of a barrel in the warning red.
 * `hazard` keeps whatever glows as it is, and so does `dark`: hardware in ink that has to stand out on white. */
export type HarmonyRole = 'furniture' | 'housing' | 'explosive' | 'hazard' | 'dark';

/** Wood stands in the workshops of Sector II only; elsewhere the same thing is made of painted steel. */
const WOODEN: ReadonlySet<ZonePalette> = new Set(
  (['hub_foundry', 'sodium_lightbox', 'ferrofluid_forge', 'amber_dew'] as const).map(
    (id) => ZONE_PALETTES[id],
  ),
);

/** Shares of the area. More ink than this turns into the second colour, larger painted parts into metal. */
const INK_MOST = 0.16;
const ACCENT_MOST = 0.06;
/** Metres under its lowest glowing part where the head of a lamp ends and its stand begins. */
const HEAD = 0.25;

type Part = 'base' | 'second' | 'metal' | 'accent' | 'ink' | 'signal';

interface Finish {
  area: number;
  /** Lightest colour of the finish: its paint without grime. */
  paint: THREE.Color;
  peak: number;
  metal: number;
  warm: boolean;
  part: Part;
}

/** Roughness and metal on white. In dark Zones every finish keeps its own. */
const PALE_SURFACE: Readonly<Record<Part, readonly [number, number]>> = {
  base: [0.74, 0.02],
  second: [0.66, 0.06],
  metal: [0.38, 0.42],
  accent: [0.5, 0.05],
  ink: [0.62, 0.08],
  signal: [0.34, 0.1],
};

const sum = (c: THREE.Color) => c.r + c.g + c.b;

/** One place for the two vertex layouts: kit pieces (aSurf) and model files (aPbr, aEmissive). */
function layoutOf(geometry: THREE.BufferGeometry) {
  const surf = geometry.getAttribute('aSurf');
  const pbr = geometry.getAttribute('aPbr');
  const emissive = geometry.getAttribute('aEmissive');
  if (surf) {
    return {
      glows: (i: number) => surf.getX(i) > 0.01,
      /** Lamps, flames and the exit have their own colours. */
      ownLight: (i: number) =>
        surf.getW(i) !== FX.NONE && surf.getW(i) !== FX.SCREEN && surf.getW(i) !== FX.BLINK,
      rough: (i: number) => surf.getY(i),
      metal: (i: number) => surf.getZ(i),
      setSurface: (i: number, rough: number, metal: number) =>
        surf.setXYZW(i, surf.getX(i), rough, metal, surf.getW(i)),
      lit: geometry.getAttribute('color'),
    };
  }
  return {
    glows: (i: number) => Math.max(emissive.getX(i), emissive.getY(i), emissive.getZ(i)) > 0.01,
    ownLight: () => false,
    rough: (i: number) => pbr.getX(i),
    metal: (i: number) => pbr.getY(i),
    setSurface: (i: number, rough: number, metal: number) => pbr.setXY(i, rough, metal),
    lit: emissive,
  };
}

/** Whether the geometry carries its finishes per vertex. Models with pictures do not. */
export const hasFinishes = (geometry: THREE.BufferGeometry): boolean =>
  geometry.hasAttribute('color') && (geometry.hasAttribute('aSurf') || geometry.hasAttribute('aPbr'));

function cast(finishes: Finish[], palette: ZonePalette, role: HarmonyRole): void {
  const total = finishes.reduce((all, f) => all + f.area, 0) || 1;
  let ink = 0;
  let accents = 0;
  finishes.sort((a, b) => b.area - a.area);
  finishes.forEach((f, rank) => {
    const share = f.area / total;
    const light = lightnessOf(f.paint);
    if (role === 'housing' || role === 'dark') f.part = f.metal > 0.8 && rank > 0 ? 'metal' : 'ink';
    else if (rank === 0) f.part = role === 'explosive' ? 'signal' : 'base';
    else if (f.metal > 0.8) f.part = 'metal';
    else if (light < 0.32 && ink + share <= INK_MOST) {
      f.part = 'ink';
      ink += share;
    } else if (f.warm && chromaOf(f.paint) > 0.07) {
      const small = accents + share <= ACCENT_MOST && role === 'furniture';
      if (small) accents += share;
      f.part = small ? 'accent' : 'metal';
    } else if (rank === 1 && role === 'explosive' && palette.pale) f.part = 'base';
    else f.part = light > 0.62 ? 'base' : 'second';
  });
}

/** Recolours a geometry that belongs to the caller. */
export function recolour(
  geometry: THREE.BufferGeometry,
  palette: ZonePalette,
  role: HarmonyRole = 'furniture',
): void {
  const position = geometry.getAttribute('position');
  const colour = geometry.getAttribute('color');
  const index = geometry.getIndex();
  const at = layoutOf(geometry);
  const finishes = new Map<number, Finish>();
  const c = new THREE.Color();
  const keyOf = (i: number): number => {
    c.setRGB(colour.getX(i), colour.getY(i), colour.getZ(i));
    // Steel, oxide and brass share one pair of roughness and metal.
    const warm = c.r > c.b * 1.6 ? 1 : 0;
    return Math.round(at.rough(i) * 100) * 1000 + Math.round(at.metal(i) * 100) * 2 + warm;
  };

  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
  const count = index?.count ?? position.count;
  for (let t = 0; t + 2 < count; t += 3) {
    const ids = [0, 1, 2].map((k) => index?.getX(t + k) ?? t + k) as [number, number, number];
    if (at.glows(ids[0])) continue;
    ids.forEach((id, k) => {
      corners[k as 0 | 1 | 2].fromBufferAttribute(position, id);
    });
    const [p, q, r] = corners;
    const area = q.sub(p).cross(r.sub(p)).length() / 2;
    for (const id of ids) {
      const key = keyOf(id);
      let finish = finishes.get(key);
      if (!finish) {
        finish = {
          area: 0,
          paint: c.clone(),
          peak: 0,
          metal: at.metal(id),
          warm: (key & 1) === 1,
          part: 'base',
        };
        finishes.set(key, finish);
      }
      finish.area += area / 3;
      if (sum(c) > finish.peak) {
        finish.peak = sum(c);
        finish.paint.copy(c);
      }
    }
  }
  cast([...finishes.values()], palette, role);

  const paints: Record<Part, THREE.Color> = {
    base: new THREE.Color(palette.base),
    second: new THREE.Color(palette.second),
    metal: new THREE.Color(palette.metal),
    accent: new THREE.Color(palette.accent),
    ink: new THREE.Color(palette.ink),
    signal: new THREE.Color(SIGNAL.explosive),
  };
  const lamp = new THREE.Color(palette.light);
  const lampPeak = Math.max(lamp.r, lamp.g, lamp.b);
  const detail = geometry.getAttribute('aMat');
  if (detail && !WOODEN.has(palette))
    for (let i = 0; i < detail.count; i++)
      if (detail.getX(i) === DETAIL.PLYWOOD) detail.setX(i, DETAIL.PLASTIC);
  const standing = palette.pale ? 'metal' : 'second';
  let stand = -Infinity;
  if (role === 'housing') {
    let lamps = Infinity;
    for (let i = 0; i < position.count; i++) if (at.glows(i)) lamps = Math.min(lamps, position.getY(i));
    if (lamps < Infinity) stand = lamps - HEAD;
  }
  for (let i = 0; i < position.count; i++) {
    if (at.glows(i)) {
      if (role === 'hazard' || role === 'dark' || at.ownLight(i)) continue;
      const { lit } = at;
      const [r, g, b] = [lit.getX(i), lit.getY(i), lit.getZ(i)];
      // Red pilot lamps warn; all others take the hue of the Zone.
      if (r > g * 2.5 && r > b * 1.8) continue;
      const k = Math.max(r, g, b) / lampPeak;
      lit.setXYZ(i, lamp.r * k, lamp.g * k, lamp.b * k);
      continue;
    }
    const finish = finishes.get(keyOf(i));
    if (!finish) continue;
    const shade = sum(c) / (finish.peak || 1);
    // On white the grime of a joint is a pencil line, not a hole.
    const kept = palette.pale ? Math.max(0.3, shade ** 0.7) : shade;
    const part = finish.part === 'ink' && position.getY(i) < stand ? standing : finish.part;
    const paint = paints[part];
    colour.setXYZ(i, paint.r * kept, paint.g * kept, paint.b * kept);
    if (!palette.pale) continue;
    at.setSurface(i, ...PALE_SURFACE[part]);
    if (detail && detail.getX(i) !== DETAIL.NONE) detail.setX(i, DETAIL.PLASTIC);
  }
}

/** A copy of the model in the colours of the Zone. The caller owns it; the original stays as it was. */
export function harmonise(
  source: THREE.BufferGeometry,
  palette: ZonePalette,
  role: HarmonyRole = 'furniture',
): THREE.BufferGeometry {
  const geometry = source.clone();
  recolour(geometry, palette, role);
  return geometry;
}

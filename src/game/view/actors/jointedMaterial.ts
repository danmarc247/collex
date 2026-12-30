/** How the corners of a jointed body find their place in the table, and the one material of the whole body. */
import {
  attribute,
  cross,
  dot,
  Fn,
  floor,
  instanceIndex,
  int,
  ivec2,
  mix,
  normalLocal,
  positionGeometry,
  reference,
  select,
  sign,
  textureLoad,
  type uniformTexture,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { crossfadeMask } from '../detail/crossfade';
import { inked } from '../ink/hatch';
import { ailmentFlags, ailmentSurface } from './ailmentSurface';
import type { Finish } from './finish';
import { hitLight, hitSurface, whiteHit } from './hitTone';
import { press } from './patina';
import { pieceSurface } from './pieceSurface';
import { LAG_TEXELS } from './secondary/lag';
import { lagged } from './secondary/lagged';
import type { FigureSkin } from './skin/maps';

/** Texels of one joint: three rows of its matrix, then its colour. */
export const TEXELS = 4;
/** Where the table puts a corner of a joint, and its direction there. */
export function posed(tableNode: ReturnType<typeof uniformTexture>, slots: number) {
  const joint = attribute<'vec4'>('joint', 'vec4');
  const texel = (i: number) =>
    textureLoad(tableNode, ivec2(int(joint.x).mul(TEXELS).add(i), int(instanceIndex)));
  const [x, y, z] = [texel(0), texel(1), texel(2)];
  const at = vec4(positionGeometry, 1);
  const place = lagged(tableNode, slots * TEXELS, joint.w, vec3(dot(x, at), dot(y, at), dot(z, at)));
  // Inverse transpose of the matrix, up to a positive factor.
  const [yz, zx, xy] = [cross(y.xyz, z.xyz), cross(z.xyz, x.xyz), cross(x.xyz, y.xyz)];
  const turned = vec3(dot(yz, normalLocal), dot(zx, normalLocal), dot(xy, normalLocal));
  return { joint, texel, place, out: turned.mul(sign(dot(x.xyz, yz))) };
}

/**
 * How far a figure has changed to its crowd body, for every pixel; and per corner 0 where its body is not drawn at
 * all, else 1. Times 0 the corners meet in one point: a hidden body costs no pixels, the mask would throw away each.
 */
export function detailOf(tableNode: ReturnType<typeof uniformTexture>, slots: number) {
  const now = textureLoad(tableNode, ivec2(slots * TEXELS + LAG_TEXELS, int(instanceIndex))).x;
  const crowd = attribute<'float'>('aDetail', 'float').greaterThan(0.5);
  const kept = select(select(crowd, now.greaterThan(0), now.lessThan(1)), 1, 0) as unknown as Node<'float'>;
  return { progress: varying(now), kept };
}

/**
 * One material for a whole body: pieces with their own finish, or the three finishes of the older bodies.
 * It follows `finishes`, which are never drawn themselves.
 */
export function createMaterial(
  tableNode: ReturnType<typeof uniformTexture>,
  slots: number,
  painted: boolean,
  own: boolean,
  finishes: Readonly<Record<Finish, THREE.MeshStandardNodeMaterial>>,
  skin: FigureSkin | null,
): THREE.MeshStandardNodeMaterial {
  const { joint, texel, place, out } = posed(tableNode, slots);
  const { progress, kept } = detailOf(tableNode, slots);
  const m = new THREE.MeshStandardNodeMaterial();
  m.name = 'figure_jointed';
  m.positionNode = Fn(() => {
    normalLocal.assign(out.normalize());
    return place.mul(kept);
  })();
  m.castShadowPositionNode = place.mul(joint.z).mul(kept);
  const detail = attribute<'float'>('aDetail', 'float');
  m.maskNode = crossfadeMask(select(detail.greaterThan(0.5), progress, progress.sub(1)));

  const finish = varying(joint.y);
  const t3 = texel(3);
  const tint = varying(t3.xyz);
  const extra = t3.w.sub(1).max(0);
  const ailments = floor(extra.div(2));
  const struck = varying(extra.sub(ailments.mul(2)));
  // The joints are shifted against each other, so a pattern does not repeat on both arms.
  const around = varying(positionGeometry.x.add(positionGeometry.z.mul(0.7)).add(joint.x.mul(0.13)));
  const body = ailmentSurface(varying(ailmentFlags(ailments)), around, varying(place.y));
  const mask = whiteHit(struck);
  if (own) {
    const piece = pieceSurface(m, tint, undefined, skin);
    m.colorNode = hitSurface(body.tint(piece.color), struck);
    m.emissiveNode = piece.light.mul(mask.oneMinus()).add(hitLight(piece.color, struck)).add(body.light);
    m.roughnessNode = mix(piece.roughness, 0.4, body.ice);
    m.metalnessNode = mix(piece.metalness, 0, body.ice.max(mask));
    inked(m, 'apart');
    return m;
  }
  const optic = finish.greaterThan(1.5);
  const plate = finish.greaterThan(0.5);
  const value = (name: 'roughness' | 'metalness') => {
    const of = (f: Finish) => reference(name, 'float', finishes[f]);
    return select(optic, of('optic'), select(plate, of('plate'), of('dark')));
  };
  const light = (name: 'color' | 'emissive', f: Finish) => reference(name, 'color', finishes[f]);
  const base = select(
    optic,
    light('color', 'optic'),
    select(plate, light('color', 'plate'), light('color', 'dark')),
  );
  const wear = painted ? press(m, positionGeometry, 2.7) : null;
  const shell = tint.mul(base).mul(attribute<'float'>('cavity', 'float'));
  const paint = wear ? wear.apply(shell, 0.58) : shell;
  m.colorNode = hitSurface(body.tint(paint), struck);
  // `select` has no type that covers both a colour and a vector.
  const glow = select(
    optic,
    tint.mul(OPTIC_GLOW),
    select(plate, light('emissive', 'plate'), light('emissive', 'dark')),
  ) as unknown as ReturnType<typeof vec3>;
  m.emissiveNode = glow.mul(mask.oneMinus()).add(hitLight(paint, struck)).add(body.light);
  m.roughnessNode = mix(value('roughness'), 0.4, body.ice);
  m.metalnessNode = mix(value('metalness'), 0, body.ice.max(mask));
  inked(m, 'apart');
  return m;
}

/** Light of a glowing part, as a multiple of its colour. */
export const OPTIC_GLOW = 1.6;

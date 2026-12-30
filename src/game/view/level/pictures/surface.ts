/** The glass of the pictures, and the same drawing as a print on the light walls. One drawing per Zone. */
import { attribute, dot, float, floor, fract, max, mix, smoothstep, uv, varying, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { type FloatNode as F, hash12, type Vec2Node as P, type Vec3Node as V } from '../../../../engine/fx';
import { glowsLikeALamp } from '../../../../engine/glow';
import { ZONE_PALETTES } from '../harmony/zonePalettes';
import type { ZoneTileset } from '../litter/litterTable.data';
import type { TilesetId } from '../tilesets';
import type { LevelUniforms } from '../uniforms';
import { MOTIFS } from './motifs';
import { type Ink, pixelOf } from './pens';
import { PICTURES, pictureHues, pictureRow } from './table.data';

/** Ink on paper: how much covers fully at its darkest, and the strength at which a line has its full tone. */
const PAPER = { line: 0.94, accent: 0.94, full: 0.65 } as const;

const vec = (c: THREE.Color): V => vec3(c.r, c.g, c.b) as V;

/** A hue of the palette as it is. Never brightened: that would make it louder than the Zone, and than a warning. */
const hue = (hex: number): V => vec(new THREE.Color(hex));

/** Where the picture is in its cycle. The clock stands at 0 with reduced motion and with reduced flashing. */
export function pictureTime(id: ZoneTileset, u: LevelUniforms): F {
  const { cycle, still } = PICTURES[id];
  return fract(u.lightTime.div(cycle).add(still)) as F;
}

/** The drawing of a Zone at the place `p` of the glass. */
const drawn = (id: ZoneTileset, u: LevelUniforms, p: P): Ink =>
  MOTIFS[PICTURES[id].motif](p, pictureTime(id, u), pixelOf(p));

/** The rail and the hood throw a little shade onto the glass, 0 at the edge. */
function shade(): F {
  const at = uv();
  return smoothstep(0, 0.05, at.x)
    .mul(smoothstep(0, 0.05, at.x.oneMinus()))
    .mul(smoothstep(0, 0.07, at.y))
    .mul(smoothstep(0, 0.16, at.y.oneMinus())) as F;
}

/** Ink never lies quite even on a print. */
const grain = (p: P): F =>
  hash12(floor(p.mul(190)) as P)
    .mul(0.2)
    .add(0.8) as F;

/**
 * The drawing of a Zone in its housing. Reads `aAt`, the place in picture units, `uv`, and the normal on paper.
 * A dark Zone has lines of light on black glass. A white one has ink on lit paper, so that no panel glows there.
 */
export function createGlass(id: ZoneTileset, u: LevelUniforms): THREE.NodeMaterial {
  const p = varying(attribute('aAt', 'vec2')) as unknown as P;
  const palette = ZONE_PALETTES[id];
  return palette.pale ? paper(id, u, p) : neon(id, u, p);
}

function neon(id: ZoneTileset, u: LevelUniforms, p: P): THREE.NodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ color: 0 });
  m.name = `neon-picture-${id}`;
  const { lead, accent } = drawn(id, u, p);
  const [first, second] = pictureHues(id).map(hue) as [V, V];
  // The accent replaces the line under it. Adding the two would make a third hue.
  const light = mix(first.mul(lead), second, accent).mul(PICTURES[id].gain);
  // The types name an emissive node only on lit materials; the renderer reads it on all.
  const glowing = m as unknown as THREE.MeshStandardNodeMaterial;
  glowing.emissiveNode = light.mul(grain(p)).mul(shade().mul(0.75).add(0.25));
  glowsLikeALamp(glowing);
  return m;
}

/** A thin dark line fades on white where a line of light still shows on black, so ink is laid on thicker. */
const soak = (strength: F): F => strength.div(PAPER.full).clamp(0, 1).pow(0.8) as F;

function paper(id: ZoneTileset, u: LevelUniforms, p: P): THREE.NodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
  m.name = `neon-picture-${id}`;
  const { light, ink, accent: tint } = ZONE_PALETTES[id];
  const { lead, accent } = drawn(id, u, p);
  const even = grain(p).mul(0.4).add(0.6);
  const lined = mix(hue(light), hue(ink), soak(lead).mul(PAPER.line).mul(even));
  m.colorNode = mix(lined, hue(tint), soak(accent).mul(PAPER.accent).mul(even)).mul(
    shade().mul(0.15).add(0.85),
  );
  return m;
}

/** Light walls: the drawing as ink on the lit print, so that the wall stays the light it is. */
function printed(id: ZoneTileset, u: LevelUniforms, p: P, light: V): V {
  const { lead, accent } = drawn(id, u, p);
  const [first, second] = pictureHues(id).map(hue) as [V, V];
  const level = max(dot(light, vec3(0.2126, 0.7152, 0.0722)), 0.2);
  const inked = mix(light, first.mul(level).mul(0.1), lead.mul(0.82));
  return mix(inked, second.mul(level).mul(0.62), accent.mul(0.9)) as V;
}

/** Light walls of the white Zones: the drawing in its hues on the black slab. No lamp, as the slab itself. */
function plotted(id: ZoneTileset, u: LevelUniforms, p: P, slab: V): V {
  const { lead, accent } = drawn(id, u, p);
  const [first, second] = pictureHues(id).map(hue) as [V, V];
  return mix(mix(slab, first, lead.mul(float(0.8))), second, accent.mul(0.9)) as V;
}

/** The picture of a Zone as a print for its light walls. */
export interface Print {
  readonly onLight: (p: P, light: V) => V;
  readonly onSlab: (p: P, slab: V) => V;
}

/** Undefined in an outpost, whose light wall keeps its film. */
export function wallPrint(id: TilesetId, u: LevelUniforms): Print | undefined {
  if (!pictureRow(id)) return undefined;
  const zone = id as ZoneTileset;
  return {
    onLight: (p, light) => printed(zone, u, p, light),
    onSlab: (p, slab) => plotted(zone, u, p, slab),
  };
}

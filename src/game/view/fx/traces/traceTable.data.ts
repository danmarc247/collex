/** What a fight leaves on the floor: the traces of each weapon, their look, their number and their colours. */
import * as THREE from 'three/webgpu';
import type { TierName } from '../../../../engine/quality';
import type { WeaponClass } from '../../../../shared/worldVocab';
import { SURFACE_WEAR } from '../../level/harmony/wearTable';
import { TILESETS, type TilesetId } from '../../level/tilesets';
import { DECAL } from '../decals';
import { CASINGS } from './traceShapes';

export type TraceKind =
  'shell' | 'case' | 'pits' | 'graze' | 'crack' | 'rubble' | 'arcs' | 'glass' | 'scorch' | 'burn';

export type TracePart = 'plastic' | 'brass' | 'stone' | 'glass' | 'ash';

export interface TraceLook {
  readonly shape: number;
  /** Half extents in metres across and along. A burn takes the size of its explosion instead. */
  readonly half: readonly [across: number, along: number];
  readonly part: TracePart;
  readonly alpha: number;
  /** Casings, strokes or handfuls of chips one mark can hold, and how many the first hit makes. */
  readonly most: number;
  readonly first: number;
  /** A new one within this distance joins the mark that is there, in metres. */
  readonly gather: number;
  /** Casings: 1 has a wide head. Chips: 1 are slivers. Arcs: 1 are cracks.
   * Strokes: half their width, as a share of `half[0]`. */
  readonly form: number;
}

export const TRACE_LOOKS: Readonly<Record<TraceKind, TraceLook>> = {
  shell: look(DECAL.casing, 0.45, 'plastic', { most: CASINGS, gather: 0.55, form: 1, alpha: 0.95 }),
  case: look(DECAL.casing, 0.45, 'brass', { most: CASINGS, gather: 0.55, alpha: 0.95 }),
  pits: look(DECAL.chips, 0.55, 'stone', { most: 4, first: 2, gather: 1.2 }),
  rubble: look(DECAL.chips, 0.75, 'stone', { most: 4, first: 2, gather: 1.1 }),
  glass: look(DECAL.chips, 0.5, 'glass', { most: 5, first: 2, gather: 0.6, form: 1 }),
  graze: look(DECAL.gouge, 0.07, 'stone', { along: 0.55, most: 3, gather: 0.4, form: 0.35 }),
  crack: look(DECAL.arcs, 0.55, 'stone', { gather: 1.3, form: 1 }),
  arcs: look(DECAL.arcs, 0.6, 'ash', { gather: 0.7 }),
  // Thin enough that the paint of the fight shows through.
  scorch: look(DECAL.burn, 0.42, 'ash', { gather: 1.1, alpha: 0.65 }),
  burn: look(DECAL.burn, 1, 'ash', { gather: 1.4, alpha: 0.65 }),
};

function look(
  shape: number,
  across: number,
  part: TracePart,
  o: Partial<Omit<TraceLook, 'shape' | 'half' | 'part'>> & { along?: number },
): TraceLook {
  const { along = across, ...rest } = o;
  return {
    shape,
    half: [across, along],
    part,
    alpha: 0.85,
    most: 1,
    first: 1,
    gather: 0.5,
    form: 0,
    ...rest,
  };
}

/** `fired`: thrown out beside the hero. `struck`: behind the target of every hit; `killed`: added by the last one. */
export interface WeaponTraces {
  readonly fired: TraceKind | null;
  readonly struck: TraceKind;
  readonly killed: TraceKind;
}

export const WEAPON_TRACES: Readonly<Record<WeaponClass, WeaponTraces>> = {
  // Shown to the player as a hammer.
  halberd: { fired: null, struck: 'crack', killed: 'rubble' },
  baton: { fired: null, struck: 'arcs', killed: 'scorch' },
  shotgun: { fired: 'shell', struck: 'pits', killed: 'pits' },
  rifle: { fired: 'case', struck: 'graze', killed: 'graze' },
  // A floodlight on a stick: it loses its glass.
  proptool: { fired: null, struck: 'glass', killed: 'glass' },
};

/** Traces a level holds at once. They share the places of the ground marks and come after every warning. */
export const TRACE_BUDGET: Readonly<Record<TierName, number>> = {
  minimal: 0,
  low: 20,
  mid: 56,
  high: 80,
  ultra: 96,
};

/** The size of a burn as a share of the explosion, and its limits, in metres. */
export const BURN = { share: 0.42, least: 0.4, most: 1.1 } as const;

/** Broken floor has the hue of the Zone, almost without its colour, so no trace looks like a drop or paint. */
export function tracePaint(id: TilesetId): Readonly<Record<TracePart, THREE.Color>> {
  const white = TILESETS[id].whiteMode;
  const { h, s } = new THREE.Color(SURFACE_WEAR[id].floor.pathColor).getHSL(
    { h: 0, s: 0, l: 0 },
    THREE.SRGBColorSpace,
  );
  const floor = (l: number) => new THREE.Color().setHSL(h, Math.min(s * 0.4, 0.1), l, THREE.SRGBColorSpace);
  return {
    plastic: new THREE.Color(white ? 0x54403b : 0x5c443d),
    brass: new THREE.Color(white ? 0x6b614a : 0x7b6f55),
    stone: floor(white ? 0.42 : 0.46),
    glass: new THREE.Color(white ? 0x646d72 : 0x8a9397),
    ash: floor(white ? 0.4 : 0.38),
  };
}

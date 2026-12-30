/** The close view of a boss: low, near and with a free line of sight. Pure geometry on the level. */
import type { PerspectiveCamera } from 'three/webgpu';
import { worldToHex } from '../../../sim/core';
import { cellIndex, type Level, Tile } from '../../../sim/level';
import { CAMERA, type CameraFocusOverride } from '../../camera';

export type CloseView = CameraFocusOverride;
interface Spot {
  readonly x: number;
  readonly z: number;
}

/** How one boss is shown. */
export interface Shot {
  /** Direction from the front of the boss to the camera, radians; negative is its right side. */
  readonly side: number;
  /** Angle of the camera above the floor, radians. */
  readonly pitch: number;
  /** Share of the picture height the body takes. */
  readonly fill: number;
  /** Strength of the lamps on it, 1 when not given. A white body needs less. */
  readonly lamps?: number;
}

const HALF = Math.tan((CAMERA.fov * Math.PI) / 360);
/** Height the camera looks at, as a share of the body: below its middle, so that the name has room underneath. */
const AIM = 0.4;
/** Other directions, tried in this order, as turns from the usual one. */
const TURNS = [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.4, -1.4, 1.9, -1.9, 2.5, -2.5, Math.PI];
const NEARER = [1, 0.88, 0.78];
/** Half the width that must be free around the line of sight, and the room the camera itself needs. */
const BODY_ROOM = 0.8;
const EYE_ROOM = 0.7;
const STEP = 0.2;
const cell = { col: 0, row: 0 };

function isFloor(level: Level, x: number, z: number): boolean {
  worldToHex(x, z, cell);
  if (cell.col < 0 || cell.row < 0 || cell.col >= level.w || cell.row >= level.h) return false;
  return level.tiles[cellIndex(level, cell.col, cell.row)] === Tile.FLOOR;
}

/** No wall on the straight line between two places on the floor. */
export function lineIsOpen(level: Level, a: Spot, b: Spot): boolean {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / STEP));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (!isFloor(level, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
  }
  return true;
}

export function eyeOf(view: CloseView): { x: number; y: number; z: number } {
  const flat = Math.cos(view.pitch) * view.distance;
  return {
    x: view.x + Math.sin(view.azimuth) * flat,
    y: Math.sin(view.pitch) * view.distance,
    z: view.z + Math.cos(view.azimuth) * flat,
  };
}

/** Puts a camera into a view at once. */
export function standAt(camera: PerspectiveCamera, view: CloseView): void {
  const { x, y, z } = eyeOf(view);
  camera.position.set(x, y, z);
  camera.lookAt(view.x, view.y, view.z);
  camera.updateMatrixWorld();
}

/** Share of the picture height that a body of `height` metres takes, about. */
export const bodyShare = (view: CloseView, height: number): number =>
  height / (2 * HALF * Math.cos(view.pitch) * view.distance);

function nearLine(p: Spot, a: Spot, b: Spot, width: number): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz);
  // Past the boss it stands behind; just behind the camera it still reaches into the picture.
  if (t < -0.1 || t > 0.85) return false;
  return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z) < width;
}

/** Camera and both sides of the body are free of walls. */
function seesBody(level: Level, eye: Spot, boss: Spot): boolean {
  const length = Math.hypot(eye.x - boss.x, eye.z - boss.z);
  const nx = ((eye.z - boss.z) / length) * BODY_ROOM;
  const nz = ((boss.x - eye.x) / length) * BODY_ROOM;
  for (let i = 0; i < 8; i++) {
    const turn = (i * Math.PI) / 4;
    if (!isFloor(level, eye.x + Math.sin(turn) * EYE_ROOM, eye.z + Math.cos(turn) * EYE_ROOM)) return false;
  }
  return [0, 1, -1].every((side) =>
    lineIsOpen(level, eye, { x: boss.x + nx * side * 0.9, z: boss.z + nz * side * 0.9 }),
  );
}

const shortTurn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** `t` = 0 is `a`, 1 is `b`. The distance changes by the same factor in the same time, so the zoom looks even. */
export function mixView(a: CloseView, b: CloseView, t: number): CloseView {
  if (t <= 0) return a;
  const mix = (from: number, to: number) => from + (to - from) * t;
  return {
    x: mix(a.x, b.x),
    y: mix(a.y, b.y),
    z: mix(a.z, b.z),
    azimuth: a.azimuth + shortTurn(a.azimuth, b.azimuth) * t,
    pitch: mix(a.pitch, b.pitch),
    distance: a.distance * (b.distance / a.distance) ** t,
  };
}

/** The camera does not dip through a wall on its way. */
function wayIsFree(level: Level, wallTop: number, from: CloseView, to: CloseView): boolean {
  for (let t = 0.4; t < 1; t += 0.06) {
    const eye = eyeOf(mixView(from, to, t));
    if (eye.y < wallTop + 0.6 && !isFloor(level, eye.x, eye.z)) return false;
  }
  return true;
}

export function chooseView(deps: {
  level: Level;
  boss: Spot & { readonly facing: number; readonly height: number };
  /** The camera of play, where the way begins. */
  play: CloseView;
  /** Others who must not stand in the picture before the boss. */
  bystanders: readonly Spot[];
  shot: Shot;
}): CloseView {
  const { level, boss, play, shot } = deps;
  const scenery = [
    ...level.props.filter((p) => p.solid).map((p) => ({ x: p.x, z: p.z, r: 0.7 })),
    ...(level.obstacles ?? []).map((o) => ({ x: o.x, z: o.z, r: o.radius })),
  ];
  const full = boss.height / (2 * HALF * Math.cos(shot.pitch) * shot.fill);
  const view = (turn: number, nearer: number): CloseView => ({
    x: boss.x,
    y: boss.height * AIM,
    z: boss.z,
    azimuth: boss.facing + shot.side + turn,
    pitch: shot.pitch,
    distance: full * nearer,
  });
  // First with everything free, then with the scenery or a long way ignored, at last only without walls.
  for (const strict of [2, 1, 0])
    for (const nearer of NEARER) {
      if (shot.fill / nearer > 0.85) continue;
      for (const turn of TURNS) {
        const close = view(turn, nearer);
        const eye = eyeOf(close);
        if (!seesBody(level, eye, boss)) continue;
        if (strict > 0 && deps.bystanders.some((p) => nearLine(p, eye, boss, 1.1))) continue;
        if (strict > 0 && scenery.some((p) => nearLine(p, eye, boss, p.r + 0.7))) continue;
        if (strict > 1 && !wayIsFree(level, 3.2, play, close)) continue;
        return close;
      }
    }
  // Shut in on all sides: from the direction of play and as steep, near enough to fill half of the picture.
  return { ...view(0, 1), azimuth: play.azimuth, pitch: play.pitch, distance: full * 1.15 };
}

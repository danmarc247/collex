/** Enemies the map names on purpose: awake packs in view, and the last hostiles of a floor wherever they are. */
import type { MinimapPack } from './data';
import { rimAngle, toRadar } from './geometry';
import { drawIcon } from './icons';

const CRIMSON = '255,36,66';

interface Pen {
  g: CanvasRenderingContext2D;
  /** 0..1 phase for pulses; constant when reduced motion is on. */
  pulse: number;
}

/** A thin ring sized by the pack, with its count. The caller sets the font. */
export function drawPackRing({ g, pulse }: Pen, pack: Pick<MinimapPack, 'n'>, x: number, y: number): void {
  g.strokeStyle = `rgba(${CRIMSON},${(0.55 + 0.25 * pulse).toFixed(3)})`;
  g.lineWidth = 1;
  g.beginPath();
  g.arc(x, y, 7 + pack.n, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = `rgba(${CRIMSON},0.9)`;
  g.fillText(`×${pack.n}`, x + 9 + pack.n, y);
}

/** One of the last hostiles: its mark in a double ring, unlike any other enemy on the map. */
export function drawStraggler({ g, pulse }: Pen, x: number, y: number, color: string): void {
  drawIcon(g, 'enemy', x, y, 1.15, color);
  g.strokeStyle = `rgba(${CRIMSON},0.95)`;
  g.lineWidth = 1.25;
  for (const radius of [7, 10 + 2 * pulse]) {
    g.beginPath();
    g.arc(x, y, radius, 0, Math.PI * 2);
    g.stroke();
  }
}

export interface RadarFrame {
  half: number;
  range: number;
  scale: number;
  azimuth: number;
  me: { x: number; z: number };
}

const stragglerPt = { x: 0, y: 0 };

/** Marks on the radar disc; those outside it are handed to `atRim` with their bearing. */
export function drawRadarStragglers(
  pen: Pen,
  spots: readonly { x: number; z: number }[] | undefined,
  f: RadarFrame,
  color: string,
  atRim: (angle: number) => void,
): void {
  if (!spots || spots.length === 0) return;
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    if (!s) continue;
    const dx = s.x - f.me.x;
    const dz = s.z - f.me.z;
    if (Math.hypot(dx, dz) > f.range) atRim(rimAngle(dx, dz, f.azimuth));
    else {
      toRadar(dx, dz, f.azimuth, f.scale, stragglerPt);
      drawStraggler(pen, f.half + stragglerPt.x, f.half + stragglerPt.y, color);
    }
  }
}

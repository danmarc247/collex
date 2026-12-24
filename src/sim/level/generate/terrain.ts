import type { Rng } from '../../core';
import { SpatialIndex2D } from '../../spatial/flatbushIndex';
import { type LevelBuilder, rectCenter } from '../builder';
import { SURF_FLOODED, SURF_GRATE, SURF_PLYWOOD, TILE_FLOOR, TILE_VOID } from './grid';
import type { GenRoom } from './layout';
import type { MapLayout } from './params';

/** 3-octave fractal Brownian motion (fBm) over Simplex 2D noise for logical elevation & moisture bands. */
function fbm(noise: (x: number, y: number) => number, x: number, y: number, freq: number): number {
  return (
    0.55 * noise(x * freq, y * freq) +
    0.3 * noise(x * freq * 2.03 + 17.3, y * freq * 2.03 - 9.1) +
    0.15 * noise(x * freq * 4.07 - 31.7, y * freq * 4.07 + 23.4)
  );
}

/** Fast 2-octave fBm over Simplex 2D noise for full-grid macro drainage passes. */
function fbm2(noise: (x: number, y: number) => number, x: number, y: number, freq: number): number {
  return 0.65 * noise(x * freq, y * freq) + 0.35 * noise(x * freq * 2.03 + 17.3, y * freq * 2.03 - 9.1);
}

/** Domain-warped fBm over Simplex 2D noise: warps coordinates for sweeping macro terrain & drainage contours. */
function warpedFbm(
  noise: (x: number, y: number) => number,
  x: number,
  y: number,
  freq: number,
  warpAmp = 6.5,
): number {
  const wf = freq * 0.65;
  const wx = noise(x * wf + 53.1, y * wf - 29.7) * warpAmp;
  const wy = noise(x * wf - 41.9, y * wf + 67.3) * warpAmp;
  return fbm2(noise, x + wx, y + wy, freq);
}

/** Maps elevation + moisture noise into logical drainage/surface bands (flooded basins -> grates -> dry slabs). */
function surfaceFromNoise(elev: number, moisture: number, baseSurface: number, allowGrate: boolean): number {
  if (elev < -0.26 && moisture > 0.06) return SURF_FLOODED;
  if (allowGrate && elev < -0.08 && moisture > 0.2) return SURF_GRATE;
  return baseSurface;
}

/**
 * Stamps macro-scale terrain features (domain-warped clearings, organic room aprons, elevation ridges
 * and continuous drainage/surface contours) using Simplex 2D noise directly onto the hex grid before
 * `b.enclose()` seals all playable edges with crisp walls.
 */
export function applyMacroTopology(
  b: LevelBuilder,
  layout: MapLayout,
  rooms: readonly GenRoom[],
  baseSurface: number,
  allowGrate: boolean,
  noise: (x: number, y: number) => number,
  _rng: Rng,
): void {
  const size = b.w;
  const tiles = b.tiles;
  const surface = b.surface;
  const lane = b.lane;
  const roomOf = b.roomOf;
  const cx = size * 0.5;
  const cy = size * 0.5;
  // Softly scale noise frequency so larger 200+ cell maps keep sweeping macro-scale contours.
  const freqScale = Math.max(0.65, Math.min(1.0, 148 / size));

  if (layout === 'prairie') {
    // Domain-warped fBm elevation + radial falloff expanse with natural monolith ridges & drainage basins.
    const roomPadIndex = SpatialIndex2D.fromBoxes(
      rooms.map((r) => ({ minX: r.x - 2, minY: r.y - 2, maxX: r.x + r.w + 1, maxY: r.y + r.h + 1 })),
    );
    const maxR = size * 0.45;
    const elevFreq = 0.036 * freqScale;
    const moistFreq = 0.044 * freqScale;
    for (let y = 3; y < size - 3; y++) {
      const dy = y - cy;
      const rowOff = y * size;
      for (let x = 3; x < size - 3; x++) {
        const i = rowOff + x;
        if (tiles[i] !== TILE_VOID) continue;
        const falloff = Math.hypot(x - cx, dy) / maxR;
        if (falloff > 1.24) continue;
        const elev = warpedFbm(noise, x, y, elevFreq, 7.5);
        if (falloff - elev * 0.22 >= 1.0) continue;
        // Natural high-elevation ridges stay solid monolith cover islands (never blocking rooms or corridors).
        if (elev > 0.34 && !lane[i] && !roomPadIndex.collidesBox(x, y, x, y)) continue;
        tiles[i] = TILE_FLOOR;
        surface[i] =
          elev < -0.08
            ? surfaceFromNoise(elev, fbm(noise, x + 113, y - 71, moistFreq), baseSurface, allowGrate)
            : baseSurface;
      }
    }
  } else if (layout === 'spoke_ring') {
    // Two concentric hex ring-roads + 6 radial spoke avenues converging on a central vault arena.
    const rInner = size * 0.21;
    const rOuter = size * 0.37;
    const ringW = 3.4;
    const elevFreq = 0.042 * freqScale;
    const moistFreq = 0.048 * freqScale;
    const sectorAng = Math.PI / 3;
    for (let y = 3; y < size - 3; y++) {
      const dy = y - cy;
      const rowOff = y * size;
      for (let x = 3; x < size - 3; x++) {
        const dx = x - cx;
        const d = Math.hypot(dx, dy);
        if (d > rOuter + ringW + 2) continue;
        const onRing = d < 9.0 || Math.abs(d - rInner) < ringW || Math.abs(d - rOuter) < ringW;
        let onSpoke = false;
        if (!onRing && d < rOuter + ringW) {
          const ang = ((Math.atan2(dy, dx) % sectorAng) + sectorAng) % sectorAng;
          onSpoke = Math.min(ang, sectorAng - ang) * d < 2.3;
        }
        if (onRing || onSpoke) {
          const i = rowOff + x;
          const elev = warpedFbm(noise, x, y, elevFreq, 5.0);
          tiles[i] = TILE_FLOOR;
          surface[i] =
            elev < -0.08
              ? surfaceFromNoise(elev, fbm(noise, x + 97, y - 53, moistFreq), baseSurface, allowGrate)
              : baseSurface;
        }
      }
    }
  } else if (layout === 'cave') {
    // Organic domain-warped fBm cavern chambers with natural flooded basins & damp rock edges.
    const elevFreq = 0.085 * freqScale;
    const moistFreq = 0.075 * freqScale;
    for (const r of rooms) {
      if (r.template) continue;
      const rc = rectCenter(r);
      const rad = Math.max(r.w, r.h) * 0.56;
      const rSurf = r.style.surface;
      const y0 = Math.max(3, r.y - 3);
      const y1 = Math.min(size - 3, r.y + r.h + 3);
      const x0 = Math.max(3, r.x - 3);
      const x1 = Math.min(size - 3, r.x + r.w + 3);
      for (let y = y0; y < y1; y++) {
        const dy = y - rc.y;
        const rowOff = y * size;
        for (let x = x0; x < x1; x++) {
          const d = Math.hypot(x - rc.x, dy);
          const elev = warpedFbm(noise, x, y, elevFreq, 3.5);
          if (d < rad + elev * 3.8) {
            const i = rowOff + x;
            tiles[i] = TILE_FLOOR;
            surface[i] =
              elev < -0.08
                ? surfaceFromNoise(elev, fbm(noise, x + 61, y - 41, moistFreq), rSurf, allowGrate)
                : rSurf;
          }
        }
      }
    }
  } else if (layout === 'courtyard') {
    // Domain-warped central civic plaza clearing with elevated monolith plinths and drainage troughs.
    const roomPadIndex = SpatialIndex2D.fromBoxes(
      rooms.map((r) => ({ minX: r.x - 2, minY: r.y - 2, maxX: r.x + r.w + 1, maxY: r.y + r.h + 1 })),
    );
    const plazaR = size * 0.24;
    const elevFreq = 0.04 * freqScale;
    const moistFreq = 0.046 * freqScale;
    for (let y = 3; y < size - 3; y++) {
      const dy = y - cy;
      const rowOff = y * size;
      for (let x = 3; x < size - 3; x++) {
        const i = rowOff + x;
        if (tiles[i] !== TILE_VOID) continue;
        const d = Math.hypot(x - cx, dy);
        if (d > plazaR * 1.28) continue;
        const elev = warpedFbm(noise, x, y, elevFreq, 6.0);
        if (d >= plazaR * (1 + elev * 0.22)) continue;
        if (elev > 0.36 && !lane[i] && !roomPadIndex.collidesBox(x, y, x, y)) continue;
        tiles[i] = TILE_FLOOR;
        surface[i] =
          elev < -0.08
            ? surfaceFromNoise(elev, fbm(noise, x + 79, y - 43, moistFreq), baseSurface, allowGrate)
            : baseSurface;
      }
    }
  } else if (layout === 'catwalk_islands') {
    // Organic elevated island aprons around chambers with grated/flooded perimeter contours.
    const elevFreq = 0.075 * freqScale;
    const moistFreq = 0.065 * freqScale;
    const fallbackSurf = allowGrate ? SURF_GRATE : baseSurface;
    for (const r of rooms) {
      if (r.template) continue;
      const rc = rectCenter(r);
      const rad = Math.max(r.w, r.h) * 0.54;
      const y0 = Math.max(3, r.y - 2);
      const y1 = Math.min(size - 3, r.y + r.h + 2);
      const x0 = Math.max(3, r.x - 2);
      const x1 = Math.min(size - 3, r.x + r.w + 2);
      for (let y = y0; y < y1; y++) {
        const dy = y - rc.y;
        const rowOff = y * size;
        for (let x = x0; x < x1; x++) {
          const i = rowOff + x;
          if (tiles[i] !== TILE_VOID) continue;
          const d = Math.hypot(x - rc.x, dy);
          const elev = warpedFbm(noise, x, y, elevFreq, 3.0);
          if (d < rad + elev * 2.6) {
            tiles[i] = TILE_FLOOR;
            surface[i] =
              elev < -0.08
                ? surfaceFromNoise(elev, fbm(noise, x + 37, y - 83, moistFreq), fallbackSurf, allowGrate)
                : fallbackSurf;
          }
        }
      }
    }
  }

  // Macro drainage & elevation surface contours across all carved floor cells (preserves anchor templates & plywood).
  const isTemplateRoom = new Uint8Array(rooms.length);
  for (let i = 0; i < rooms.length; i++) if (rooms[i]?.template) isTemplateRoom[i] = 1;
  const contourFreq = 0.032 * freqScale;
  const moistFreq = 0.042 * freqScale;
  for (let y = 2; y < size - 2; y++) {
    const rowOff = y * size;
    for (let x = 2; x < size - 2; x++) {
      const i = rowOff + x;
      if (tiles[i] !== TILE_FLOOR) continue;
      const cur = surface[i] as number;
      if (cur === SURF_PLYWOOD) continue;
      const rid = roomOf[i] as number;
      if (rid >= 0 && isTemplateRoom[rid]) continue;
      const elev = fbm2(noise, x, y, contourFreq);
      if (elev >= -0.1) continue;
      const moist = noise((x + 131) * moistFreq, (y - 59) * moistFreq);
      const next = surfaceFromNoise(elev, moist, cur, allowGrate);
      if (next !== cur) surface[i] = next;
    }
  }
}

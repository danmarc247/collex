/**
 * Decal atlas: one procedural canvas of 8 x 8 tiles (128 px each) shared by the floor, the
 * walls and the props. Drawn once per session from code (no image files), deterministic.
 *
 * Channels (the canvas is opaque; shapes are added per channel):
 *  - R: paint or tape coverage (the material picks the colour)
 *  - G: darkening (oil, cracks, grime, grate slots, the dark half of hazard stripes)
 *  - B: gloss / standing water (oil sheen, water in slots and cracks)
 * Tiles are addressed by the ids in `TILE`. Stencil glyphs are tiles `GLYPH0 + index` in
 * `GLYPHS`. Tiles are drawn "north up": local v = 0 is the north edge (-z) of a floor cell.
 */
import * as THREE from 'three/webgpu';
import { seedOf, viewRng } from '../rng';
import { DECALS } from '../tuning';

export const ATLAS_TILES = 8;
const PX = 128;

export const TILE = {
  NONE: 0,
  DRAIN: 1,
  MANHOLE: 2,
  TAPE_CROSS: 3,
  TAPE_T: 4,
  HAZARD: 5,
  EDGE_LINE: 6,
  EDGE_CORNER: 7,
  DASH: 8,
  ARROW: 9,
  OIL: 10,
  OIL_SMALL: 11,
  CRACK: 12,
  CRACK_BRANCH: 13,
  SCORCH: 14,
  TYRE: 15,
  /** Prop labels. */
  LABEL_HAZARD: 16,
  LABEL_BARCODE: 17,
  LABEL_TAG: 18,
  LABEL_ARROW: 19,
  LABEL_STRIPES: 20,
  LABEL_VENT: 21,
  LABEL_GRILLE: 22,
  /** First stencil glyph; glyph i is GLYPH0 + i. */
  GLYPH0: 24,
} as const;

/** Glyphs available as stencil tiles (digits first). */
export const GLYPHS = '0123456789ACDEHKLMOPRSTUX-';

export function glyphTile(ch: string): number {
  const i = GLYPHS.indexOf(ch);
  return i < 0 ? TILE.NONE : TILE.GLYPH0 + i;
}

type Channel = 'r' | 'g' | 'b';
const CHANNEL_FILL: Record<Channel, string> = { r: '#ff0000', g: '#00ff00', b: '#0000ff' };

let shared: THREE.CanvasTexture | null = null;

/** The shared atlas texture (created on first use, kept for the session). */
export function decalAtlas(): THREE.CanvasTexture {
  if (shared) return shared;
  const size = PX * ATLAS_TILES;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('decal atlas: 2D canvas unavailable');
  g.fillStyle = '#000000';
  g.fillRect(0, 0, size, size);
  const scratch = document.createElement('canvas');
  scratch.width = PX;
  scratch.height = PX;
  const s = scratch.getContext('2d');
  if (!s) throw new Error('decal atlas: 2D canvas unavailable');

  /** Draws `paint` (white shapes on transparent) into one channel of tile `id`. */
  const draw = (id: number, ch: Channel, paint: (c: CanvasRenderingContext2D) => void, alpha = 1) => {
    s.globalCompositeOperation = 'source-over';
    s.clearRect(0, 0, PX, PX);
    s.save();
    s.fillStyle = '#ffffff';
    s.strokeStyle = '#ffffff';
    paint(s);
    s.restore();
    s.globalCompositeOperation = 'source-in';
    s.fillStyle = CHANNEL_FILL[ch];
    s.fillRect(0, 0, PX, PX);
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = alpha;
    g.drawImage(scratch, (id % ATLAS_TILES) * PX, Math.floor(id / ATLAS_TILES) * PX);
    g.restore();
  };
  const rng = viewRng(seedOf(DECALS.atlasSeed));

  // Drain grate: frame, slots full of water.
  draw(TILE.DRAIN, 'g', (c) => {
    c.globalAlpha = 0.55;
    c.fillRect(22, 22, 84, 84);
    c.globalAlpha = 1;
    for (let i = 0; i < 7; i++) c.fillRect(30 + i * 10.5, 30, 5, 68);
  });
  draw(TILE.DRAIN, 'b', (c) => {
    for (let i = 0; i < 7; i++) c.fillRect(30 + i * 10.5, 30, 5, 68);
    c.globalAlpha = 0.5;
    c.fillRect(14, 14, 100, 100);
  });
  // Manhole: ring and a cross-hatch.
  draw(TILE.MANHOLE, 'g', (c) => {
    c.lineWidth = 6;
    c.beginPath();
    c.arc(64, 64, 50, 0, Math.PI * 2);
    c.stroke();
    c.globalAlpha = 0.45;
    c.lineWidth = 3;
    for (let i = -3; i <= 3; i++) {
      c.beginPath();
      c.moveTo(64 + i * 12 - 30, 24);
      c.lineTo(64 + i * 12 + 30, 104);
      c.stroke();
    }
  });
  draw(TILE.MANHOLE, 'b', (c) => {
    c.lineWidth = 4;
    c.beginPath();
    c.arc(64, 64, 50, 0, Math.PI * 2);
    c.stroke();
  });
  // Gaffer tape: a cross and a T, slightly crooked with torn ends.
  const tape = (c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number) => {
    const a = Math.atan2(y1 - y0, x1 - x0);
    const len = Math.hypot(x1 - x0, y1 - y0);
    c.save();
    c.translate(x0, y0);
    c.rotate(a);
    c.beginPath();
    c.moveTo(0, -w / 2);
    for (let i = 0; i <= 4; i++) c.lineTo(len, -w / 2 + (w * i) / 4 + (i % 2 ? 2 : -2));
    c.lineTo(0, w / 2);
    for (let i = 4; i >= 0; i--) c.lineTo(i % 2 ? 2 : -1, -w / 2 + (w * i) / 4);
    c.fill();
    c.restore();
  };
  draw(TILE.TAPE_CROSS, 'r', (c) => {
    tape(c, 34, 38, 96, 92, 12);
    tape(c, 94, 34, 36, 94, 12);
  });
  draw(TILE.TAPE_T, 'r', (c) => {
    tape(c, 30, 44, 98, 42, 12);
    tape(c, 64, 44, 66, 100, 12);
  });
  // Hazard stripes: paint in R, the black stripes in G.
  const stripes = (c: CanvasRenderingContext2D, phase: number) => {
    for (let i = -4; i < 8; i++) {
      c.beginPath();
      const x = i * 32 + phase;
      c.moveTo(x, 0);
      c.lineTo(x + 16, 0);
      c.lineTo(x + 16 + PX, PX);
      c.lineTo(x + PX, PX);
      c.fill();
    }
  };
  draw(TILE.HAZARD, 'r', (c) => {
    c.beginPath();
    c.rect(0, 30, PX, 68);
    c.clip();
    stripes(c, 0);
  });
  draw(TILE.HAZARD, 'g', (c) => {
    c.beginPath();
    c.rect(0, 30, PX, 68);
    c.clip();
    stripes(c, 16);
  });
  // Painted lines: along the south edge, a corner, a centre dash, an arrow.
  draw(TILE.EDGE_LINE, 'r', (c) => c.fillRect(0, 100, PX, 11));
  draw(TILE.EDGE_CORNER, 'r', (c) => {
    c.fillRect(0, 100, 111, 11);
    c.fillRect(100, 0, 11, 111);
  });
  draw(TILE.DASH, 'r', (c) => c.fillRect(14, 58, 100, 12));
  draw(TILE.ARROW, 'r', (c) => {
    c.beginPath();
    c.moveTo(64, 14);
    c.lineTo(100, 56);
    c.lineTo(76, 56);
    c.lineTo(76, 112);
    c.lineTo(52, 112);
    c.lineTo(52, 56);
    c.lineTo(28, 56);
    c.closePath();
    c.fill();
  });
  // Oil: soft dark blots with a glossy centre.
  const blot = (c: CanvasRenderingContext2D, n: number, r: number) => {
    for (let i = 0; i < n; i++) {
      const x = 64 + (rng() - 0.5) * r;
      const y = 64 + (rng() - 0.5) * r;
      const rr = 8 + rng() * r * 0.45;
      const gr = c.createRadialGradient(x, y, 0, x, y, rr);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)');
      gr.addColorStop(0.7, 'rgba(255,255,255,0.6)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr;
      c.beginPath();
      c.arc(x, y, rr, 0, Math.PI * 2);
      c.fill();
    }
  };
  draw(TILE.OIL, 'g', (c) => blot(c, 9, 70));
  draw(TILE.OIL, 'b', (c) => blot(c, 5, 40), 0.8);
  draw(TILE.OIL_SMALL, 'g', (c) => blot(c, 5, 40));
  draw(TILE.OIL_SMALL, 'b', (c) => blot(c, 3, 26), 0.8);
  // Cracks: jagged polylines, water in them.
  const crack = (c: CanvasRenderingContext2D, branches: number) => {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const walk = (x: number, y: number, a: number, steps: number, w: number) => {
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x, y);
      for (let i = 0; i < steps; i++) {
        a += (rng() - 0.5) * 0.9;
        x += Math.cos(a) * 9;
        y += Math.sin(a) * 9;
        c.lineTo(x, y);
      }
      c.stroke();
      return { x, y, a };
    };
    const end = walk(-4, 40 + rng() * 48, (rng() - 0.5) * 0.4, 16, 3);
    for (let b = 0; b < branches; b++) walk(30 + rng() * 60, 40 + rng() * 48, rng() * 6.28, 5, 1.6);
    return end;
  };
  draw(TILE.CRACK, 'g', (c) => crack(c, 1));
  draw(TILE.CRACK_BRANCH, 'g', (c) => crack(c, 3));
  draw(TILE.CRACK, 'b', (c) => crack(c, 0), 0.6);
  // Scorch: radial soot with streaks.
  draw(TILE.SCORCH, 'g', (c) => {
    const gr = c.createRadialGradient(64, 64, 4, 64, 64, 60);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr;
    c.fillRect(0, 0, PX, PX);
  });
  // Tyre marks: two worn parallel bands.
  draw(TILE.TYRE, 'g', (c) => {
    c.globalAlpha = 0.55;
    c.fillRect(0, 34, PX, 14);
    c.fillRect(0, 80, PX, 14);
  });

  // Prop labels.
  draw(TILE.LABEL_HAZARD, 'r', (c) => {
    c.beginPath();
    c.moveTo(64, 10);
    c.lineTo(118, 64);
    c.lineTo(64, 118);
    c.lineTo(10, 64);
    c.closePath();
    c.fill();
  });
  draw(TILE.LABEL_HAZARD, 'g', (c) => {
    c.font = 'bold 64px monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('!', 64, 68);
  });
  draw(TILE.LABEL_BARCODE, 'r', (c) => c.fillRect(8, 30, 112, 68));
  draw(TILE.LABEL_BARCODE, 'g', (c) => {
    for (let x = 16; x < 112; x += 3 + Math.floor(rng() * 4))
      c.fillRect(x, 38, 1 + Math.floor(rng() * 3), 40);
    c.fillRect(16, 84, 60, 6);
  });
  draw(TILE.LABEL_TAG, 'r', (c) => c.fillRect(6, 34, 116, 60));
  draw(TILE.LABEL_TAG, 'g', (c) => {
    c.font = 'bold 30px monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(DECALS.tagText, 64, 56);
    c.fillRect(16, 76, 96, 4);
  });
  draw(TILE.LABEL_ARROW, 'r', (c) => {
    c.beginPath();
    c.moveTo(64, 12);
    c.lineTo(108, 60);
    c.lineTo(80, 60);
    c.lineTo(80, 116);
    c.lineTo(48, 116);
    c.lineTo(48, 60);
    c.lineTo(20, 60);
    c.closePath();
    c.fill();
  });
  draw(TILE.LABEL_STRIPES, 'r', (c) => stripes(c, 0));
  draw(TILE.LABEL_STRIPES, 'g', (c) => stripes(c, 16));
  draw(TILE.LABEL_VENT, 'g', (c) => {
    for (let i = 0; i < 9; i++) c.fillRect(14, 14 + i * 12, 100, 6);
  });
  draw(TILE.LABEL_GRILLE, 'g', (c) => {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) c.fillRect(12 + x * 13.5, 12 + y * 13.5, 8, 8);
  });

  // Stencil glyphs: bold, with the bridges a stencil leaves.
  for (let i = 0; i < GLYPHS.length; i++) {
    const ch = GLYPHS[i] ?? ' ';
    draw(TILE.GLYPH0 + i, 'r', (c) => {
      c.font = 'bold 118px monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ch, 64, 70);
      c.globalCompositeOperation = 'destination-out';
      c.fillRect(0, 62, PX, 5);
      c.fillRect(61, 0, 5, 30);
    });
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.name = 'decal-atlas';
  tex.colorSpace = THREE.NoColorSpace;
  tex.flipY = false;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  shared = tex;
  return tex;
}

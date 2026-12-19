/**
 * Procedural 2D hexagonal paving grid in TSL (pure math, zero textures).
 *
 * Maps world xz into a pointy-top hex lattice (scale = hexes per metre). Returns:
 *  - edge:   0..1 groove mask along the hex bevels (1 in the recessed seam, 0 on the slab face)
 *  - hash:   0..1 deterministic per-hex hash for subtle slab tone/wear variation
 *  - vertex: 0..1 pinpoint mask near hex vertices (for rare glowing maintenance studs)
 */
import { abs, dot, float, floor, fract, max, min, sin, smoothstep, step, vec2 } from 'three/tsl';
import type { FloatNode, Vec2Node } from './tsl';

export interface HexSample {
  edge: FloatNode;
  hash: FloatNode;
  vertex: FloatNode;
}

const R = vec2(1, 1.7320508);
const H = vec2(0.5, 0.8660254);

/** Exact distance to hex border (0.5 at edge, 0 at centre). */
function hexDist(p: Vec2Node): FloatNode {
  const a = abs(p);
  return max(dot(a, normalizeHex()), a.x) as FloatNode;
}

function normalizeHex(): Vec2Node {
  return vec2(0.5, 0.8660254);
}

export function hexGrid(worldXZ: Vec2Node, scale = 0.72, grooveWidth = 0.055): HexSample {
  const p = worldXZ.mul(scale);
  // Two offset rectangular lattices; whichever centre is closer owns the hex.
  const a = p.sub(floor(p.div(R)).mul(R)).sub(H);
  const pShift = p.sub(H);
  const b = pShift.sub(floor(pShift.div(R)).mul(R)).sub(H);
  const useA = step(dot(a, a), dot(b, b));
  const gv = a.mul(useA).add(b.mul(float(1).sub(useA)));
  const id = p.sub(gv);

  const d = hexDist(gv);
  const edge = smoothstep(float(0.5 - grooveWidth), float(0.495), d) as FloatNode;
  const hash = fract(sin(dot(floor(id.mul(2).add(0.5)), vec2(127.1, 311.7))).mul(43758.5453)) as FloatNode;
  // Rare subtle marker near hex centre/corner on select tiles.
  const vertex = smoothstep(0.08, 0.02, min(abs(gv.x), abs(gv.y)).add(abs(d.sub(0.42)))) as FloatNode;
  return { edge, hash, vertex };
}

/**
 * The outline of an attack marker: a bright rim between two dark lines. On dark floors the rim
 * stands out, on paint of any colour the dark lines do. The outer line lies inside the marked area,
 * so the marker still ends exactly where the hit ends.
 */
import { abs, clamp, Fn, float, If, max, min, sin, smoothstep } from 'three/tsl';
import type { Node } from 'three/webgpu';

type F = Node<'float'>;

export const MARKER_EDGE = {
  /** Width of each dark line in metres; about three pixels in the play camera. */
  line: 0.075,
  /** Width of the bright rim: a share of the marker's size, but never thinner than this many metres. */
  rimShare: 0.045,
  rimMin: 0.1,
  /** Width of the dark line on each side of a dashed boss line, in metres. */
  beside: 0.05,
  /** Pale core of such a line: its share of the bright width, and how much white is mixed in. */
  coreWidth: 0.45,
  coreShare: 0.55,
  color: 0x040203,
  /**
   * The outline is this much more opaque than the area it encloses. Even the faintest marker gets an
   * opaque outline with it; bright paint would shine through the dark lines otherwise.
   */
  cover: 1.6,
} as const;

export interface MarkerShape {
  /** Local coordinates, -1 to 1 across the marker. */
  x: F;
  z: F;
  r: F;
  theta: F;
  /** Half the angle of a cone in radians, pi or more for a circle. */
  half: F;
  /** Half extents in metres. */
  sx: F;
  sz: F;
}

/** Metres from a place in the marker to its outline, for each shape. */
export function edgeDistance(s: MarkerShape): { disk: F; sector: F; line: F } {
  const rim = float(1).sub(s.r).mul(s.sx) as F;
  const beside = sin(clamp(s.half.sub(abs(s.theta)), 0, Math.PI / 2))
    .mul(s.r)
    .mul(s.sx) as F;
  const sides = float(1).sub(abs(s.x)).mul(s.sx) as F;
  const end = float(1).sub(s.z).mul(s.sz) as F;
  return { disk: rim, sector: min(rim, beside) as F, line: min(sides, end) as F };
}

/** Metres from a place in the marker to its outline, evaluating only the active shape branch. */
export function edgeDistanceFor(shape: F, s: MarkerShape): F {
  return Fn(() => {
    const away = float(0).toVar();
    If(shape.lessThan(0.5), () => {
      away.assign(float(1).sub(s.r).mul(s.sx));
    })
      .ElseIf(shape.lessThan(1.5), () => {
        const rim = float(1).sub(s.r).mul(s.sx);
        const beside = sin(clamp(s.half.sub(abs(s.theta)), 0, Math.PI / 2))
          .mul(s.r)
          .mul(s.sx);
        away.assign(min(rim, beside));
      })
      .Else(() => {
        const sides = float(1).sub(abs(s.x)).mul(s.sx);
        const end = float(1).sub(s.z).mul(s.sz);
        away.assign(min(sides, end));
      });
    return away;
  })() as unknown as F;
}

/** Cover of the bright rim and of the two dark lines at `d` metres inside the outline. */
export function markerEdge(d: F, size: F): { rim: F; dark: F } {
  const e = MARKER_EDGE;
  const soft = 0.018;
  const rimEnd = max(size.mul(e.rimShare), float(e.rimMin)).add(e.line) as F;
  const from = (at: F | number): F => {
    const a = float(at as number) as F;
    return smoothstep(a.sub(soft), a.add(soft), d) as F;
  };
  // Outside a sector the angular distance clamps to zero. Keep that whole region transparent.
  const inside = smoothstep(0, 0.012, d) as F;
  const rim = from(e.line).mul(float(1).sub(from(rimEnd))) as F;
  const all = inside.mul(float(1).sub(from(rimEnd.add(e.line) as F))) as F;
  return { rim, dark: all.sub(rim).clamp(0, 1) as F };
}

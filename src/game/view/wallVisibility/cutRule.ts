/**
 * Which wall columns sink to a low edge (`?walls=cut`): those between the player and the camera, as
 * far out as their full height would still cover the body. The shader version is in `cutNode.ts`;
 * both read CUT. Distances are measured from the player to the column's centre, in metres.
 */
export const CUT = {
  /** Height that stays of a column, in metres. */
  edge: 0.35,
  /** Along the line to the camera: starts to sink at `back`, is down at `near`. */
  back: -1.1,
  near: -0.3,
  /** Added to the length that a full column covers; the way back up takes `fadeAlong`. */
  reach: 0.9,
  fadeAlong: 0.9,
  /** To each side of that line: down up to `side`, full height again after `fadeSide` more. */
  side: 1.5,
  fadeSide: 0.8,
} as const;

const smooth = (lo: number, hi: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

/**
 * 0 full height .. 1 cut to the edge.
 * @param along metres towards the camera, @param across metres to the side
 * @param covered length of floor that a full column hides behind it (height / camera slope)
 */
export function cutWeight(along: number, across: number, covered: number): number {
  const far = covered + CUT.reach;
  return (
    smooth(CUT.back, CUT.near, along) *
    (1 - smooth(far, far + CUT.fadeAlong, along)) *
    (1 - smooth(CUT.side, CUT.side + CUT.fadeSide, Math.abs(across)))
  );
}

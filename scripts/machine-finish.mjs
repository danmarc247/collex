/**
 * Gives a baked machine both finishes, as src/game/view/ink/finishes.ts does for models without pictures:
 * its smoothest parts become polished and its rough ones clearly matt. The order of the parts stays as baked.
 */
/** Roughness 0 to 255: polished up to the first number, matt from the second one. */
const POLISHED = 0.3 * 255;
const MATT = 0.6 * 255;
/** Compression of small pictures moves a value by about this much, so polished parts keep this distance. */
const MARGIN = 12;
/** Share of the surface that is polished at least, and that lies between the two ends at most. */
const LEAST = 0.05;
const BETWEEN = 0.5;
/** Shares that become polished and that stay below matt where a picture lacks an end. */
const SMOOTHEST = 0.1;
const SMOOTHER = 0.42;

/**
 * `rough` holds three equal numbers per pixel of a square picture and is changed in place. It is
 * black where the model has no surface, and the seams beside that are left out of the count.
 */
export function twoEnds(rough, size) {
  const count = new Uint32Array(256);
  let all = 0;
  const on = (x, y) => rough[(y * size + x) * 3] > 0;
  for (let y = 3; y < size - 3; y++)
    for (let x = 3; x < size - 3; x++) {
      if (!on(x, y) || !on(x - 3, y) || !on(x + 3, y) || !on(x, y - 3) || !on(x, y + 3)) continue;
      count[rough[(y * size + x) * 3]]++;
      all++;
    }
  const below = (value) => count.reduce((sum, n, v) => (v <= value ? sum + n : sum), 0) / all;
  const level = (share) => {
    let sum = 0;
    for (let v = 0; v < 256; v++) {
      sum += count[v];
      if (sum >= share * all) return Math.max(1, v);
    }
    return 255;
  };
  const polished = below(POLISHED - MARGIN);
  if (polished >= LEAST && below(MATT) - polished <= BETWEEN) return rough;
  // Straight lines through: nothing, the smoothest share, the smoother share, and fully rough.
  const low = polished >= LEAST ? POLISHED - MARGIN : level(SMOOTHEST);
  const high = Math.max(low + 1, level(SMOOTHER));
  const points = [
    [0, 0],
    [low, POLISHED - MARGIN],
    [high, MATT + 4],
    [255, 255],
  ];
  const curve = Uint8Array.from({ length: 256 }, (_, v) => {
    const k = Math.max(
      1,
      points.findIndex(([at]) => v <= at),
    );
    const [[x0, y0], [x1, y1]] = [points[k - 1], points[k]];
    return Math.round(y0 + ((v - x0) / Math.max(1, x1 - x0)) * (y1 - y0));
  });
  for (let i = 0; i < rough.length; i++) rough[i] = curve[rough[i]];
  return rough;
}

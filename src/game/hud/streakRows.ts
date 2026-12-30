/**
 * The rows of light that drag out of the kill counter. Their ragged ends slide back into the number while the time
 * runs out, so the drawing itself is the clock. One path for each step, computed once.
 */

/** Rows and dropouts near their ends for each of the five steps. */
const STEPS = [
  { rows: 7, breaks: 1 },
  { rows: 11, breaks: 2 },
  { rows: 17, breaks: 2 },
  { rows: 25, breaks: 3 },
  { rows: 34, breaks: 4 },
] as const;

/** Fixed noise from 0 to 1. The picture is the same on every start. */
function noise(n: number): number {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}
const bar = (x: number, y: number, long: number, tall: number) =>
  `M${x.toFixed(1)} ${y.toFixed(1)}h${long.toFixed(1)}v${tall.toFixed(1)}h-${long.toFixed(1)}z`;

/** The path in a box of 100 by 100. The lowest row is whole and goes the full way: it can be read as a time bar. */
function draw({ rows, breaks }: (typeof STEPS)[number]): string {
  let d = bar(0, 96, 100, 4);
  for (let i = 0; i < rows; i++) {
    const y = (i + 0.15 + noise(i + rows) * 0.7) * (92 / rows);
    const tall = 1 + noise(i * 3 + 1) ** 3 * 3;
    const end = 22 + 74 * noise(i * 7 + rows) ** 0.9;
    let x = end * (0.5 + 0.35 * noise(i * 5 + 2));
    d += bar(0, y, x, tall);
    for (let k = 0; k < breaks; k++) {
      x += 1.5 + noise(i * 11 + k) * 5;
      const long = 1 + noise(i * 13 + k * 3) * 6;
      if (x + long > 100) break;
      d += bar(x, y, long, tall);
      x += long;
    }
  }
  return d;
}
export const ROWS: readonly string[] = STEPS.map(draw);

/** The torn right edge of the black field, in a box of 100 by 100. The left side is whole. */
export const EDGE: string = (() => {
  let d = 'M0 0';
  let y = 0;
  for (let i = 0; y < 100; i++) {
    d += `H${(100 * noise(i * 17 + 5) ** 0.8).toFixed(1)}`;
    y = Math.min(100, y + 2 + noise(i * 19 + 3) * 7);
    d += `V${y.toFixed(1)}`;
  }
  return `${d}H0z`;
})();

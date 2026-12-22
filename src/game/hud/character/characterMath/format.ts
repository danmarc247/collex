/** Number texts of the character screen. */

/** One decimal, always shown, e.g. 43.2 or 20.0. */
export function fmt1(v: number): string {
  return (Math.round(v * 10) / 10).toFixed(1);
}

/** Signed one-decimal segment label, e.g. "+19.2". */
export function fmtSigned1(v: number): string {
  const r = Math.round(v * 10) / 10;
  return `${r < 0 ? '-' : '+'}${Math.abs(r).toFixed(1)}`;
}

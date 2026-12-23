/** All dimensions are in CSS pixels. Renderer resolution and DPR do not affect HUD layout. */
export function hudViewScale(width: number, height: number): number {
  const ratio = Math.min(width / 1280, height / 720);
  return Math.max(0.8, Math.min(2, Math.round(ratio ** 0.6 * 10) / 10));
}

export function effectiveScale(view: number, uiScale: 'auto' | number, textScale: number): number {
  const base = uiScale === 'auto' ? view : uiScale;
  return Math.max(0.7, Math.min(2.6, Math.round(base * textScale * 1000) / 1000));
}

export function isCompact(width: number, height: number, scale: number): boolean {
  return width < 1000 * scale || height < 560 * scale;
}

export const interfaceScales: readonly (readonly [string, string])[] = [
  ['auto', 'Auto'],
  ...Array.from({ length: 13 }, (_, i) => {
    const n = (i + 8) / 10;
    return [String(n), n.toFixed(1)] as const;
  }),
];

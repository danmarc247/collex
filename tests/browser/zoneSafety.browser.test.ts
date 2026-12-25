import { expect, test } from 'vitest';
import { ORBITAL_GLITCH_PALETTE, ORBITAL_GLITCH_VARIANTS } from '../../src/engine/orbitalGlitchVariants';
import { startIntroLoader } from '../../src/game/overlays/introLoader';
import { createZonePreloadOverlay } from '../../src/game/overlays/zonePreloadOverlay';

test('reduce flashing retains the zone fade but stops the moving stripe and pulse', async () => {
  const cover = createZonePreloadOverlay(true);
  try {
    await cover.show('Zone 0', undefined, true);
    const root = document.querySelector<HTMLElement>('.zone-preload-overlay');
    if (!root) throw new Error('zone cover missing');
    const stripe = root.querySelector('.zone-preload-scanline');
    const pulse = root.querySelector('.zone-preload-pulse');
    if (!stripe || !pulse) throw new Error('zone animations missing');
    expect(getComputedStyle(stripe).display).toBe('none');
    expect(getComputedStyle(pulse).animationName).toBe('none');
    expect(getComputedStyle(root).transitionProperty).toBe('opacity');
    cover.finish();
    expect(root.dataset.state).toBe('fading');
    await cover.show('Outpost', undefined, false);
    expect(getComputedStyle(stripe).display).not.toBe('none');
    expect(getComputedStyle(pulse).animationName).toBe('zone-preload-pulse');
  } finally {
    cover.dispose();
  }
});

test('boot progress paints the selected orbital accent on the real loader canvas', async () => {
  const loader = startIntroLoader(true);
  try {
    const root = document.querySelector<HTMLElement>('.intro-loader');
    const ctx = root?.querySelector<HTMLCanvasElement>('canvas')?.getContext('2d');
    if (!root || !ctx) throw new Error('intro canvas missing');
    const variant = ORBITAL_GLITCH_VARIANTS.find((v) => v.id === root.dataset.glitchVariant);
    if (!variant) throw new Error('intro variant missing');
    expect(root.dataset.glitchProfile).toBe(variant.glitchProfile);
    expect(root.dataset.glitchDirection).toBe(variant.direction > 0 ? 'cw' : 'ccw');
    const colours = new Set<string>();
    const fill = ctx.fill.bind(ctx);
    ctx.fill = () => {
      colours.add(String(ctx.fillStyle).toUpperCase());
      fill();
    };
    loader.setProgress(70, 'COMPILING');
    await new Promise(requestAnimationFrame);
    expect(root.querySelector('.intro-loader-stage')?.textContent).toBe('COMPILING');
    expect(Number.parseInt(root.querySelector('.intro-loader-pct')?.textContent ?? '', 10)).toBeGreaterThan(
      0,
    );
    expect(colours).toContain(variant.accentHex);
    expect(colours).toContain(ORBITAL_GLITCH_PALETTE.crimsonPulse);
    for (const colour of colours) expect(Object.values(ORBITAL_GLITCH_PALETTE)).toContain(colour);
  } finally {
    loader.dispose();
  }
});

import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const css = (name: string) => readFileSync(`src/game/hud/${name}`, 'utf8');
const found = (text: string, pattern: RegExp) => pattern.exec(text)?.[1] ?? '';
const channel = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const onBlack = (hex: string, opacity: number) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) =>
    channel(Number.parseInt(hex.slice(i, i + 2), 16) * opacity),
  );
  return (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) / 0.05;
};

describe('faded HUD text', () => {
  const muted = found(css('skinTokens.css'), /--ui-ink-muted:\s*(#\w{6})/);
  test.each([
    ['token', found(css('skinTokens.css'), /--ui-hud-idle-opacity:\s*([\d.]+)/)],
    ['fallback', found(css('styles/responsive.css'), /--ui-hud-idle-opacity,\s*([\d.]+)\)/)],
  ])('muted text keeps 4.5:1 at the idle opacity (%s)', (_name, opacity) => {
    expect(onBlack(muted, Number(opacity))).toBeGreaterThanOrEqual(4.5);
  });
});

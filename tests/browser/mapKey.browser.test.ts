import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { initialHudState } from '../../src/game/hud';
import { createMinimap } from '../../src/game/hud/minimap';
import { drawIcon } from '../../src/game/hud/minimap/icons';
import { drawMapGlyph } from '../../src/game/hud/minimap/mapGlyph';

test('radar exit and both map keys share the same paths and localized station names', async () => {
  const { createWorldMap } = await import('../../src/game/hud/worldMap');
  const { mapGlyphs, stations } = await import('../../src/game/hud/glyphs');
  const { stationName } = await import('../../src/game/hud/strings');
  const { HUD_STATION_KINDS } = await import('../../src/game/contracts');
  const host = document.createElement('div');
  host.className = 'hud';
  document.body.append(host);
  const mm = createMinimap();
  host.append(mm.el);
  const atlas = createWorldMap();
  host.append(atlas.dialog.el);
  try {
    const s = { ...initialHudState(), depth: 1, map: { w: 12, h: 12, tiles: Array(144).fill(1), rev: 1 } };
    mm.update(s);
    mm.setExpanded(true);
    atlas.update(s);
    atlas.setOpen(true);
    const keys = host.querySelectorAll<HTMLDetailsElement>('details.map-key');
    expect(keys).toHaveLength(2);
    for (const key of keys) {
      expect(key.querySelector('svg')).toBeNull();
      key.open = true;
      await expect.poll(() => key.querySelectorAll('svg').length).toBe(14);
      for (const data of Object.values(mapGlyphs))
        expect(key.querySelector(`[data-icon="${data.key}"] path`)?.getAttribute('d')).toBe(data.d);
      for (const kind of HUD_STATION_KINDS) {
        const icon = key.querySelector(`[data-icon="${stations[kind].key}"]`);
        expect(icon?.getAttribute('width')).toBe('16');
        expect(icon?.parentElement?.textContent).toBe(
          kind === 'exit' ? 'OUTPOST EXIT' : stationName(kind, 1),
        );
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 60));
    const next = { ...s, depth: 0 };
    mm.update(next);
    atlas.update(next);
    for (const key of keys) {
      for (const kind of HUD_STATION_KINDS)
        expect(key.querySelector(`[data-icon="${stations[kind].key}"]`)?.parentElement?.textContent).toBe(
          kind === 'exit' ? 'OUTPOST EXIT' : stationName(kind, 0),
        );
    }
    const shots = import.meta.env.VITE_GLYPH_SHOTS;
    if (shots) {
      mm.setExpanded(false);
      mm.el.style.visibility = 'hidden';
      await page.screenshot({ path: `${shots}/atlas-key.png` });
    }
    const canvas = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 24;
      return c.getContext('2d') as CanvasRenderingContext2D;
    };
    for (const mark of Object.keys(mapGlyphs) as (keyof typeof mapGlyphs)[]) {
      const actual = canvas(),
        expected = canvas();
      if (mark === 'exit') drawIcon(actual, 'exit', 12, 12, 2);
      else drawMapGlyph(actual, mark, 12, 12, 24, '#18e0d0');
      if (mapGlyphs[mark].dashed) expected.setLineDash([1.5, 2]);
      expected.strokeStyle = '#18e0d0';
      expected.lineWidth = 1.25;
      expected.lineCap = 'square';
      expected.stroke(new Path2D(mapGlyphs[mark].d));
      expect(actual.canvas.toDataURL()).toBe(expected.canvas.toDataURL());
    }
  } finally {
    mm.dispose?.();
    host.remove();
    atlas.dialog.dispose();
  }
});

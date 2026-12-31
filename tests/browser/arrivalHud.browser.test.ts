import { expect, test } from 'vitest';
import { ARRIVALS, createCameraRig } from '../../src/game/camera';
import { createArrivalHud } from '../../src/game/overlays/arrival';

test.each(['opening', 'zone', 'hub', 'finale'] as const)(
  'HUD follows the %s camera and releases controls on bypass',
  (kind) => {
    const root = document.createElement('div');
    root.innerHTML =
      '<div class="layer-play"><button>Map</button></div><div class="zone-overlay"></div><button class="dbg-trigger"></button><dialog open></dialog>';
    const show = createArrivalHud(root);
    const rig = createCameraRig(1);
    let ms = 0;
    expect(show(rig.arrivalProgress)).toBe(1);
    rig.startFlyby(0, 0, kind, () => ms);
    const sample = (fraction: number) => {
      const goal = 1000 * ARRIVALS[kind].seconds * fraction;
      do {
        ms = Math.min(goal, ms + 100);
        rig.update({ x: 0, z: 0 }, null, 1 / 60, ms / 1000);
      } while (ms < goal);
      return show(rig.arrivalProgress);
    };
    expect(sample(0)).toBe(0);
    expect(sample(0.74)).toBe(0);
    for (const layer of root.querySelectorAll<HTMLElement>('.layer-play,.zone-overlay,.dbg-trigger'))
      expect(layer.style.visibility).toBe('hidden');
    expect(root.querySelector('dialog')?.style.visibility).toBe('');
    expect(show(1)).toBe(1);
    expect(root.querySelector<HTMLElement>('.layer-play')?.style.visibility).toBe('');
    expect(sample(0.875)).toBeCloseTo(0.5);
    expect(sample(1)).toBe(1);
    expect(root.querySelector<HTMLElement>('.layer-play')?.style.opacity).toBe('');
  },
);

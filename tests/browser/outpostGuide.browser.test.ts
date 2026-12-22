import { expect, test } from 'vitest';
import type { CameraRig } from '../../src/game/camera';
import { createHudStore } from '../../src/game/hud';
import { createHubNameplates } from '../../src/game/hud/hubLabels';
import { createHubLabels } from '../../src/game/hudSync/hubLabels';

test('Foundry guidance names Philippa, Pell, then the Sector II gate even in contextual mode', () => {
  const hud = createHubNameplates();
  const state = { ...createHudStore().getState(), depth: 1 };
  const project = createHubLabels((_, x, y) => ({ x, y: 200 - y * 30, ok: true }), undefined);
  const stations = [
    { kind: 'supervisor', x: 100, z: 0 },
    { kind: 'merchant', x: 300, z: 0 },
    { kind: 'gate', x: 500, z: 0 },
  ] as const;
  for (const [beat, name] of [
    ['kroll_briefing', 'PHILIPPA MARROW'],
    ['gear_draw', 'PELL HARGREAVE'],
    ['gate_deploy', 'Sector II transit gate'],
    ['complete', null],
  ] as const) {
    const hubLabels = project(
      stations,
      true,
      '',
      false,
      {} as CameraRig,
      { w: 600, h: 400 },
      undefined,
      undefined,
      false,
      beat,
    );
    hud.update({ ...state, hubLabels });
    const guided = hud.el.querySelectorAll('[data-guided]');
    expect(guided.length).toBe(name ? 1 : 0);
    if (name) expect(guided[0]?.textContent).toContain(name);
    expect(hud.el.querySelector<HTMLElement>('.contact-beam')?.hidden).toBe(!name);
  }
});

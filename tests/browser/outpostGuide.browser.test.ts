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
  }
});

test('Pell speaks on his own label and the pool clears the line for panels and other crew', () => {
  const hud = createHubNameplates();
  const state = { ...createHudStore().getState(), depth: 0 };
  const project = createHubLabels((_, x, y) => ({ x, y: 200 - y * 30, ok: true }), undefined);
  const line = 'A replacement cartridge is waiting at the supply post.';
  const labels = project(
    [{ kind: 'merchant', x: 100, z: 0 }],
    true,
    '',
    true,
    {} as CameraRig,
    { w: 320, h: 400 },
    [{ id: 'pell', x: 200, z: 0 }],
    undefined,
    false,
    undefined,
    [{ id: 'quartermaster', idleLine: line }],
  );
  hud.update({ ...state, hubLabels: labels });
  expect(hud.el.querySelector('[data-speaking]')?.textContent).toContain('Pell Hargreave');
  expect(hud.el.querySelectorAll('[data-speaking]')).toHaveLength(1);
  expect(hud.el.textContent).toContain(line);
  hud.update({ ...state, hubLabels: labels, openStation: 'merchant' });
  expect(hud.el.textContent).not.toContain(line);
  hud.update({
    ...state,
    hubLabels: project([], true, '', true, {} as CameraRig, { w: 320, h: 400 }, [
      { id: 'solis', x: 100, z: 0 },
    ]),
  });
  expect(hud.el.querySelector('[data-speaking]')).toBeNull();
});

test('ordinary crew names and idle lines clear the resource panel', () => {
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;left:20px;top:20px;width:220px;height:100px';
  const hud = createHubNameplates([panel]);
  hud.el.style.position = 'fixed';
  document.body.append(panel, hud.el);
  try {
    for (const idleLine of [undefined, 'The platform is clear.']) {
      const crew = { kind: null, name: 'Kroll', x: 200, y: 55, speaker: true };
      hud.update({ ...createHudStore().getState(), hubLabels: [idleLine ? { ...crew, idleLine } : crew] });
      const plate = hud.el.querySelector('.hub-nameplate');
      expect(plate?.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        panel.getBoundingClientRect().bottom + 8,
      );
    }
  } finally {
    panel.remove();
    hud.el.remove();
  }
});

test('Contact out of view: the highlighted name at the edge carries an arrow towards it', () => {
  const hud = createHubNameplates();
  document.body.append(hud.el);
  try {
    const project = createHubLabels((_, x, y) => ({ x, y: 200 - y * 30, ok: true }), undefined);
    for (const [x, arrow] of [
      [900, '→'],
      [-300, '←'],
    ] as const) {
      const hubLabels = project(
        [{ kind: 'supervisor', x, z: 0 }],
        true,
        '',
        false,
        {} as CameraRig,
        { w: 600, h: 400 },
        undefined,
        undefined,
        false,
        'kroll_briefing',
      );
      hud.update({ ...createHudStore().getState(), depth: 1, hubLabels });
      const guided = hud.el.querySelector('[data-guided]');
      expect(guided?.textContent?.startsWith(`${arrow} `)).toBe(true);
    }
  } finally {
    hud.el.remove();
  }
});

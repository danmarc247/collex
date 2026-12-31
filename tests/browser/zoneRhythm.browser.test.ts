import { expect, test } from 'vitest';
import { SAMPLES } from '../../src/engine/audio/samples/manifest';
import { recordingFor } from '../../src/engine/audio/sounds/routing';
import { mountDropRoom } from '../../src/game/game/dropRoom';
import { afflictionMotion } from '../../src/game/hud/afflictionMotion';
import { createSim, destroySim } from '../../src/sim/create';
import { applyDebugCommand, isDebugCommand } from '../../src/sim/debugSandbox';
import type { SimInternal } from '../../src/sim/systems/internal';

// Scenario: Affliction onset and recovery
test('glow only on onset, reapplication cancels expiry, reduced motion hides immediately', async () => {
  const row = document.createElement('div'),
    chip = document.createElement('span');
  chip.hidden = true;
  row.append(chip);
  document.body.append(row);
  const motion = afflictionMotion(row);
  try {
    const show = (on: boolean) => motion.update(chip, on, 'red');
    show(true);
    show(true);
    expect(chip.getAnimations()).toHaveLength(1);
    show(false);
    expect(motion.fading()).toBe(true);
    show(true);
    expect(motion.fading()).toBe(false);
    expect(chip.hidden).toBe(false);
    show(false);
    const fading = chip.getAnimations().find((a) => a.effect?.getTiming().duration === 160);
    if (!fading) throw Error('missing fade');
    const finished = new Promise((resolve) => fading.addEventListener('finish', resolve, { once: true }));
    fading.finish();
    await finished;
    expect(chip.hidden).toBe(true);
    row.dataset.reducedMotion = 'true';
    show(true);
    show(false);
    expect(chip.hidden).toBe(true);
    expect(motion.fading()).toBe(false);
  } finally {
    motion.dispose();
    row.remove();
  }
});

// Scenario: Drop cues
test('all twelve buttons drop the requested gear and route to eleven recordings', () => {
  const sim = createSim({ scene: 'hub', seed: 7 }) as SimInternal;
  const names = new Set<string>();
  const room = mountDropRoom((c) => {
    if (isDebugCommand(c)) applyDebugCommand(sim, c);
  });
  try {
    const buttons = document.querySelectorAll<HTMLButtonElement>('[data-testid="drop-room"] button');
    expect(buttons.length).toBe(12);
    buttons.forEach((b, i) => {
      sim.events.length = 0;
      b.click();
      const event = sim.events.find((e) => e.type === 'drop');
      if (!event) throw Error(b.textContent);
      expect(event.tier).toBe(1 + Math.floor(i / 2));
      expect(event.gear).toBe(i % 2 ? 'armor' : 'weapon');
      const key = recordingFor(event, `drop_t${event.tier}`);
      expect(SAMPLES[key]?.group).toBe('loot');
      names.add(key);
    });
    expect(names.size).toBe(11);
  } finally {
    room.dispose();
    destroySim(sim);
  }
});

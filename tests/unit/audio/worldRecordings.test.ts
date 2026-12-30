import { expect, test } from 'vitest';
import { WORLD_SAMPLES } from '../../../src/engine/audio/samples/world.data';
import { EVENT_SOUNDS, SOUNDS } from '../../../src/engine/audio/sounds';

test('recorded enemy cues cover movement, alert, wind-up, hurt and death in each Sector', () => {
  const routed = new Set(Object.values(EVENT_SOUNDS).flat());
  for (const [sector, count] of [5, 4, 4, 4, 3].entries()) {
    const cues = Object.entries(WORLD_SAMPLES).filter(
      ([, cue]) => cue.group === 'enemy' && cue.scope === `sector-${sector + 1}`,
    );
    for (const role of ['move', 'aggro', 'telegraph', 'hurt', 'death']) {
      const matching = cues.filter(([name]) => name.startsWith(`${role}_`) || name.endsWith(`_${role}`));
      expect(matching).toHaveLength(count);
      for (const [name, cue] of matching) {
        expect(SOUNDS[name]).toBeDefined();
        expect(routed.has(name), name).toBe(true);
        expect(cue.variants).toBe(4);
      }
    }
  }
});

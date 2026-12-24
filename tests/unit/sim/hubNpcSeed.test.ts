/** Spec npc-and-lore-generation, "Generating NPC callsigns and barks": pinned output of one seed. */
import { expect, test, vi } from 'vitest';
import {
  createHubNpcSim,
  generateHubNpcBark,
  HUB_NPC_ROLES,
  snapshotHubNpcs,
} from '../../../src/sim/npc/hubNpcs';

test('seed 67890 gives these callsigns and barks, without Math.random()', () => {
  const random = vi.spyOn(Math, 'random');
  const callsigns = snapshotHubNpcs(createHubNpcSim(67890)).operators.map((op) => op.callsign);
  const barks = HUB_NPC_ROLES.map((role) => generateHubNpcBark(67890, role, 0));
  expect(random).not.toHaveBeenCalled();
  random.mockRestore();
  expect({ callsigns, barks }).toMatchInlineSnapshot(`
    {
      "barks": [
        "The bottom shelf won't shut properly. I'll do it after my coffee.",
        "Where did I put my cloth? The little prism has fogged up again.",
        "A lamp keeps flickering out by the transit ring. This pen is nearly finished.",
      ],
      "callsigns": [
        "QM-04-E9",
        "OPT-04-F4",
        "ARC-04-M3",
      ],
    }
  `);
});

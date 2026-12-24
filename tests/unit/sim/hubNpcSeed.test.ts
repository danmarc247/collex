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
        "OUTPOST-04 STORES // Sodium-cooled capacitors logged at 84% tolerance. Verify serial stamps before transit.",
        "Bench NX-04: Infrared targeting reticle drifting 0.4 milliradians off zero. K-04 visor sync remains within spec.",
        "CONDUIT MONITOR // Checksum drift across node 04 under Cryo-Bulkhead 11. Archival ledger stamped and verified.",
      ],
      "callsigns": [
        "QM-04-E9",
        "OPT-04-F4",
        "ARC-04-M3",
      ],
    }
  `);
});

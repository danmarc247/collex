/** The sector overview reads the progress of the character, not a report of the last outpost. */

import { afterEach, describe, expect, test } from 'vitest';
import { buildCampaignProgress, createCampaignFeed } from '../../../src/game/contracts/campaignProgress';
import { atlasZoneAccess } from '../../../src/game/hud/worldMap';
import type { TilesetId } from '../../../src/game/view/level/tilesets';
import { noActions } from '../../../src/sim/actions';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { type ExtendedSaveData, parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import {
  deployPrologueZone0,
  ensureSector1State,
  setSector1Progress,
} from '../../../src/sim/systems/flowState';
import { deploySector1Zone } from '../../../src/sim/systems/flowZone';
import { markZoneCleared } from '../../../src/sim/systems/sectorProgress';
import { addSignatureRelic } from '../../../src/sim/systems/signatureDrop';
import { Run } from '../../../src/sim/traits';

const sims: SimInternal[] = [];
const make = (opts: Parameters<typeof createSim>[0]): SimInternal => {
  const sim = createSim(opts) as SimInternal;
  sims.push(sim);
  return sim;
};
afterEach(() => {
  for (const s of sims.splice(0)) destroySim(s);
});

const access = (sim: SimInternal, zone: TilesetId) => {
  const run = sim.world.get(Run);
  if (!run) throw new Error('no run');
  return atlasZoneAccess(zone, { scene: run.scene, depth: run.depth, campaign: buildCampaignProgress(sim) });
};
const clearZone1 = (sim: SimInternal) => {
  const s1 = ensureSector1State(sim);
  setSector1Progress(
    sim,
    s1,
    markZoneCleared(s1.progress, 'corroded_noir', { tick: 60, mapEmptied: true, bossDefeated: true }).state,
  );
};

describe('campaign progress of the sector overview', () => {
  test('new game: every zone is locked in the tutorial', () => {
    const sim = make({ seed: 7, scene: 'hub', skipPrologue: false });
    deployPrologueZone0(sim);
    expect(buildCampaignProgress(sim)).toEqual({
      openZones: [],
      outpost2Open: false,
      outpost3Open: false,
      currentZone: null,
    });
  });

  test('debug jump out of the tutorial: the first zone is open', () => {
    const sim = make({ seed: 7, scene: 'hub', skipPrologue: false });
    const actions = noActions();
    actions.commands.push({ type: 'deploy_scene', scene: 'tenement' });
    step(sim, actions);
    expect(access(sim, 'corroded_noir').locked).toBe(false);
  });

  test('progress in a zone counts at once: the next zone opens without a visit to the outpost', () => {
    const sim = make({ seed: 7, scene: 'hub' });
    expect(deploySector1Zone(sim, 'corroded_noir').ok).toBe(true);
    expect(access(sim, 'corroded_noir').note).toBe('You are here');
    expect(access(sim, 'subdeck_media').locked).toBe(true);
    clearZone1(sim);
    expect(access(sim, 'subdeck_media').note).toBe('Deploy at Outpost-04');
  });

  test('loaded save that starts in a zone: the zones of the save are open', () => {
    const first = make({ seed: 7, scene: 'hub' });
    clearZone1(first);
    const save = parseSave(JSON.parse(JSON.stringify(toSave(first)))) as ExtendedSaveData;
    const loaded = make({ seed: 7, scene: 'tenement', save });
    expect(access(loaded, 'corroded_noir').locked).toBe(false);
    expect(access(loaded, 'subdeck_media').locked).toBe(false);
    expect(access(loaded, 'cyanotype_vault').locked).toBe(true);
  });

  test('the feed keeps its object while nothing changes', () => {
    const sim = make({ seed: 7, scene: 'hub' });
    const feed = createCampaignFeed();
    const before = feed.read(sim);
    expect(feed.read(sim).campaign).toBe(before.campaign);
    expect(before.sector1Gate).not.toBeNull();
    clearZone1(sim);
    expect(feed.read(sim).campaign.openZones).toContain('subdeck_media');
  });
});

test('boss relic progress reaches the atlas once per change and survives a save', () => {
  const sim = make({ seed: 7, scene: 'hub' });
  const feed = createCampaignFeed();
  const before = feed.read(sim).campaign;
  addSignatureRelic(sim, [], 'corroded_noir', 3);
  const after = feed.read(sim).campaign;
  expect(after).not.toBe(before);
  expect(before.signatures?.corroded_noir).toBeUndefined();
  expect(after.signatures?.corroded_noir).toEqual({ kills: 1, misses: 1, found: [] });
  expect(feed.read(sim).campaign).toBe(after);
  const restored = make({ seed: 7, scene: 'hub', save: toSave(sim) });
  expect(buildCampaignProgress(restored).signatures).toEqual(after.signatures);
});

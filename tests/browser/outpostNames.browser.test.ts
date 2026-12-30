/** Every panel of an outpost carries the name of that outpost and of its operator. */
import { describe, expect, test } from 'vitest';
import { buildStashPanelViewModel } from '../../src/game/contracts/outpostSnapshots';
import { buildCalibrationBenchViewModel } from '../../src/game/game/hubInteractionRouter';
import { formatSpeakerDisplayName } from '../../src/game/hud/conversation';
import { createHubBountyPanel } from '../../src/game/hud/hubBountyPanel';
import { createStashPanel } from '../../src/game/hud/stashPanel';
import { createCalibrationBenchPanel } from '../../src/game/hud/stations/calibrationBench';
import { createTelemetryWallPanel } from '../../src/game/hud/telemetryWallPanel';
import { outpostAt } from '../../src/game/outpostNames';
import { createSim, destroySim } from '../../src/sim/create';

const TITLES = [
  'OUTPOST-04 // PROJECTION SANCTUARY',
  'OUTPOST II // SODIUM SANCTUARY',
  'OUTPOST III // OPTIC SANCTUARY',
  'OUTPOST IV // BLEACHED SANCTUARY',
  'OUTPOST V // COLLAPSE SANCTUARY',
];
/** Any outpost name in a text, as written in headers. */
const outpostsIn = (text: string) => [...new Set(text.match(/OUTPOST(?:-04| [IV]+)(?= \/\/)/g) ?? [])];

describe.each(TITLES.map((title, depth) => ({ title, depth })))('$title', ({ title, depth }) => {
  const label = title.split(' // ')[0] as string;

  test('stash, bench, telemetry wall and bounty board name this outpost and no other', () => {
    const sim = createSim({ seed: 7, scene: 'hub', depth });
    const stash = createStashPanel();
    stash.update(buildStashPanelViewModel(sim));
    const bench = createCalibrationBenchPanel();
    const benchView = buildCalibrationBenchViewModel(sim);
    bench.update(benchView);
    destroySim(sim);
    const wall = createTelemetryWallPanel();
    wall.update(null, null, null, depth);
    const board = createHubBountyPanel();
    board.update(null, null, null, null, depth);
    const headers = [stash, bench, wall, board].map((p) => outpostsIn(p.el.textContent ?? ''));
    expect(headers).toEqual([[label], [label], [label], [label]]);

    // A message after a refused change carries no outpost: the header stays.
    const { hubDepth: _, ...message } = benchView;
    bench.update({ ...message, statusMessage: 'INSUFFICIENT SCRIP' });
    const text = bench.el.textContent ?? '';
    expect(outpostsIn(text)).toEqual([label]);

    const operator = formatSpeakerDisplayName(depth === 1 || depth === 3 ? 'gaffer' : 'solis');
    expect(outpostAt(depth).benchOperator.toUpperCase()).toBe(operator);
    expect(text).toContain(`${label} // ${operator}`);
    expect(text).toContain(`${outpostAt(depth).benchOperator}: Select a Chassis Profile`);
  });
});

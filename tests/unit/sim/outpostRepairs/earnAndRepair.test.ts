import { afterEach, describe, expect, it, vi } from 'vitest';
import { step } from '../../../../src/sim/step';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { REPAIR_SITES, readRepair } from '../../../../src/sim/systems/outpostRepairs';
import { finishedReplays, offersFor } from '../../../../src/sim/systems/replayContracts';
import { PLAYER } from '../../../../src/sim/tuning/player';
import { noActions } from '../../../../src/sim/world/actions';
import { Inventory, Run } from '../../../../src/sim/world/traits';
import {
  closeSims,
  finishReplay,
  held,
  open,
  press,
  reopen,
  siteAt,
  spotAt,
  stand,
  travel,
  veteranSave,
} from './kit';

afterEach(() => {
  closeSims();
  vi.useRealTimers();
});

/** Everything a price or a reward could touch. */
const purse = (sim: SimInternal) => {
  const { scrip, xp, level, stims, friction } = sim.world.get(Run) as Record<string, unknown> &
    object as Record<string, unknown>;
  return structuredClone({ scrip, xp, level, stims, friction, inventory: sim.world.get(Inventory) });
};

describe('earning a repair', () => {
  it('an ordinary finished replay earns one repair', () => {
    const sim = open(veteranSave());
    expect(held(sim)).toEqual({ unspent: 0, done: [] });
    finishReplay(sim);
    expect(finishedReplays(sim)).toBe(1);
    expect(held(sim).unspent).toBe(1);
  });

  it('a finished contract earns the same one repair', () => {
    const sim = open(veteranSave());
    const offer = offersFor(sim, 'splintered_web')[0];
    if (!offer) throw new Error('no contract on offer');
    finishReplay(sim, offer.id);
    expect(held(sim).unspent).toBe(1);
  });

  it('never holds more repairs than there are broken sites', () => {
    const save = veteranSave();
    save.outpostRepairs = { unspent: 1, done: REPAIR_SITES.slice(1).map((s) => s.id) };
    const sim = open(save);
    finishReplay(sim);
    expect(held(sim).unspent).toBe(1);
  });
});

describe('repairing', () => {
  // Scenario: Choosing a repair
  it.each(REPAIR_SITES.map((s, depth) => [s.id, depth] as const))(
    '%s: interact at the site restores it and a crew member speaks',
    (id, depth) => {
      const site = siteAt(depth);
      const save = veteranSave(depth);
      save.outpostRepairs = { unspent: 2, done: [] };
      const sim = open(save);
      expect(sim.world.get(Run)?.depth).toBe(depth);
      stand(sim, spotAt(sim, site));
      expect(sim.world.get(Run)?.nearStation).toBe('');
      expect(readRepair(sim)).toMatchObject({ near: true, repaired: false, ready: true });
      const before = purse(sim);
      const events = press(sim);
      expect(held(sim)).toEqual({ unspent: 1, done: [id] });
      expect(readRepair(sim)).toMatchObject({ repaired: true, ready: false });
      expect(events).toContainEqual({ type: 'outpost_repair', site: id, x: site.x, z: site.z });
      expect(events.filter((e) => e.type === 'bark')).toEqual([
        { type: 'bark', speaker: site.speaker, line: site.line },
      ]);
      expect(purse(sim), 'nothing is paid').toEqual(before);
      press(sim);
      expect(held(sim), 'a repaired site takes no second repair').toEqual({ unspent: 1, done: [id] });
    },
  );

  it('does nothing without a repair in hand or out of reach', () => {
    const site = siteAt(1);
    const empty = open(veteranSave(1));
    stand(empty, spotAt(empty, site));
    press(empty);
    expect(held(empty).done).toEqual([]);

    const save = veteranSave(1);
    save.outpostRepairs = { unspent: 1, done: [] };
    const far = open(save);
    stand(far, spotAt(far, site, 3.2));
    press(far);
    expect(held(far)).toEqual({ unspent: 1, done: [] });
  });

  it('stays out of the way of every station', () => {
    for (let depth = 0; depth < REPAIR_SITES.length; depth++) {
      const sim = open(veteranSave(depth));
      const site = siteAt(depth);
      for (const s of sim.level.stations) {
        expect(Math.hypot(s.x - site.x, s.z - site.z), `${site.id} and ${s.kind}`).toBeGreaterThan(
          PLAYER.stationRange,
        );
      }
      closeSims();
    }
  });
});

describe('time away', () => {
  // Scenario: Returning after a long absence
  it('returning after a long absence finds the same repair and the same repaired site, whatever the clock says', () => {
    vi.useFakeTimers({ now: new Date('2026-01-01T08:00:00Z') });
    const play = (away: string): string => {
      let sim = open(veteranSave());
      finishReplay(sim);
      travel(sim, 0);
      finishReplay(sim);
      travel(sim, 4);
      stand(sim, spotAt(sim, siteAt(4)));
      press(sim);
      expect(held(sim)).toEqual({ unspent: 1, done: ['hub_collapse'] });
      vi.setSystemTime(new Date(away));
      sim = reopen(sim);
      for (let i = 0; i < 120; i++) step(sim, noActions());
      expect(held(sim)).toEqual({ unspent: 1, done: ['hub_collapse'] });
      travel(sim, 1);
      stand(sim, spotAt(sim, siteAt(1)));
      press(sim);
      return JSON.stringify(held(sim));
    };
    const soon = play('2026-01-01T08:01:00Z');
    vi.setSystemTime(new Date('2026-01-01T08:00:00Z'));
    const years = play('2041-07-09T23:59:59Z');
    vi.setSystemTime(new Date('2026-01-01T08:00:00Z'));
    const backwards = play('1999-12-31T00:00:00Z');
    expect(soon).toBe('{"unspent":0,"done":["hub_collapse","hub_foundry"]}');
    expect(years).toBe(soon);
    expect(backwards).toBe(soon);
  });

  it('never reads the system clock while a repair is earned, used, saved and loaded', () => {
    const now = vi.spyOn(Date, 'now');
    const perf = vi.spyOn(performance, 'now');
    const sim = open(veteranSave());
    finishReplay(sim);
    travel(sim, 4);
    stand(sim, spotAt(sim, siteAt(4)));
    now.mockClear();
    perf.mockClear();
    press(sim);
    expect(held(reopen(sim)).done).toEqual(['hub_collapse']);
    expect(now).not.toHaveBeenCalled();
    expect(perf).not.toHaveBeenCalled();
    now.mockRestore();
    perf.mockRestore();
  });

  it('keeps a skipped repair through more replays and other outposts', () => {
    const sim = open(veteranSave());
    finishReplay(sim);
    for (const depth of [0, 2, 3]) {
      travel(sim, depth);
      step(sim, noActions());
    }
    expect(held(sim)).toEqual({ unspent: 1, done: [] });
    finishReplay(sim);
    expect(held(sim)).toEqual({ unspent: 2, done: [] });
  });
});

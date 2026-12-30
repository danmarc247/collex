/**
 * The bot plays one Zone replay under one contract, or without any (scaled-route-board 3.2). Opt-in:
 * `CONTRACT_RUN=blackout:7:white_void CONTRACT_OUT=<folder> npx vitest run <this file>`; `none` is the
 * ordinary replay. Same character, seed, Zone and gear for every contract. Only measures: it writes one
 * JSON row, and has no pass or fail.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, test } from 'vitest';
import {
  destroyLocalSession,
  localSession,
  startLocalSession,
} from '../../../src/game/contracts/simTransport';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { xpForLevel } from '../../../src/sim/systems/rating';
import { activeReplay, offersFor } from '../../../src/sim/systems/replayContracts';
import { Drop, Run } from '../../../src/sim/world/traits';
import { saveAt } from '../fixtures/campaignRoute';
import { ScriptedPlayer } from './campaign/scriptedPlayer';
import { type Try, tryZone } from './campaign/visit';

const [contract = '', seedText = '', zone = ''] = (process.env.CONTRACT_RUN ?? '').split(':');
const LEVEL = 27;
const MAX_TRIES = 6;
const MAX_BOARDS = 200;

/** The same character after as many finished replays as it takes until the board offers the contract. */
function startWithOffer(seed: number): SimInternal {
  const save = saveAt(4, { cleared: 3, level: LEVEL, loadout: { weapon: 'rifle', tier: 3 } });
  for (let finished = 0; finished < MAX_BOARDS; finished++) {
    const board = { ...save, seed, replayContracts: { finished, cleared: {} } };
    const sim = startLocalSession({ seed, scene: 'hub', depth: 4, save: board }) as SimInternal;
    if (contract === 'none' || offersFor(sim, zone).some((o) => o.id === contract)) return sim;
    destroyLocalSession(sim);
  }
  throw new Error(`no board offers ${contract} for ${zone}`);
}

/** All XP of a character so far. */
function xpOf(sim: SimInternal): number {
  const run = sim.world.get(Run);
  let sum = run?.xp ?? 0;
  for (let level = 1; level < (run?.level ?? 1); level++) sum += xpForLevel(level);
  return sum;
}

describe.skipIf(!contract)('a contract, played by the bot', () => {
  test(`${contract}, seed ${seedText}, ${zone}`, { timeout: 3600_000 }, () => {
    const seed = Number(seedText);
    const sim = startWithOffer(seed);
    const p = new ScriptedPlayer(sim, 'rifle');
    const drops: Record<string, number> = {};
    let steps = 0;
    let firstHit: number | null = null;
    const played = new Set<string>();
    p.onTick = (events) => {
      steps++;
      const replay = activeReplay(sim);
      if (replay) played.add(replay.contracts.join('+') || 'none');
      for (const ev of events) {
        if (ev.type === 'hit' && !ev.player) firstHit ??= steps;
        if (ev.type !== 'drop') continue;
        const drop = [...sim.world.query(Drop)].find((e) => (e as number) === ev.entity)?.get(Drop);
        const name = drop?.item ? `${drop.item.kind} T${drop.item.tier}` : ev.what;
        drops[name] = (drops[name] ?? 0) + (drop?.item ? 1 : (drop?.amount ?? 1));
      }
    };
    const xpBefore = xpOf(sim);
    const tries: Try[] = [];
    while (tries.at(-1)?.end !== 'clear' && tries.length < MAX_TRIES) {
      const attempt = tryZone(p, {
        type: 'deploy_zone',
        zoneId: zone,
        ...(contract !== 'none' && tries.length === 0 && { contract }),
      });
      tries.push(attempt);
      if (attempt.end === 'refused') break;
      if (attempt.end !== 'clear')
        p.play((a) =>
          a.commands.push(attempt.end === 'dead' ? { type: 'respawn' } : { type: 'travel', to: 'hub' }),
        );
    }
    if ([...played].join() !== contract) throw new Error(`played ${[...played]} instead of ${contract}`);
    const row = {
      contract,
      seed,
      zone,
      end: tries.at(-1)?.end,
      deaths: tries.filter((t) => t.end === 'dead').length,
      lost: tries.filter((t) => t.end === 'lost').length,
      minutes: tries.reduce((sum, t) => sum + t.steps, 0) / 3600,
      firstFightSeconds: (firstHit ?? Number.NaN) / 60,
      kills: tries.reduce((sum, t) => sum + t.kills, 0),
      stims: tries.reduce((sum, t) => sum + t.stims, 0),
      /** Damage taken, in full health bars; what a shield absorbed counts too. */
      healthLost: tries.flatMap((t) => Object.values(t.lost)).reduce((sum, d) => sum + d, 0),
      bossSeconds: tries.flatMap((t) => t.bosses).reduce((sum, b) => sum + b.steps, 0) / 60,
      xp: xpOf(sim) - xpBefore,
      killedBy: tries.map((t) => t.killedBy),
      lostAt: tries.map((t) => t.lostAt),
      drops,
    };
    const out = resolve(process.env.CONTRACT_OUT ?? 'test-results/contracts');
    mkdirSync(out, { recursive: true });
    writeFileSync(resolve(out, `${contract}-${seed}-${zone}.json`), JSON.stringify(row, null, 1));
    // The save of the session must still work after the run.
    localSession(sim).save();
    destroyLocalSession(sim);
  });
});

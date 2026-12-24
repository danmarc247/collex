/**
 * After an ending every person of every outpost has one closing talk (Collex-4rc3). Played in the running
 * game: walk up, listen, answer, and the station opens. The second visit opens the station at once.
 */
import { expect, test } from 'vitest';
import type { StationKind } from '../../src/sim/level/schema';
import { saveAt } from '../unit/fixtures/campaignRoute';
import { type SavedGame, storyWithEnding, withSavedGame } from './fixtures/savedGame';

const STATIONS: readonly StationKind[] = [
  'merchant',
  'gaffer',
  'supervisor',
  'vending',
  'proptable',
  'dubbing',
  'gate',
];

/** Who works where. Outpost-04 has Kroll at the board; the bench of the others changes hands. */
const crew = (board: string, bench: string) => [
  'Pell Hargreave',
  bench,
  board,
  'Sunil',
  'Odalys',
  'Teddy',
  'Ludo',
];
const CREW: Readonly<Record<number, readonly string[]>> = {
  0: crew('Kroll', 'Solis'),
  1: crew('Philippa', 'Marguerite'),
  2: crew('Philippa', 'Solis'),
  3: crew('Philippa', 'Marguerite'),
  4: crew('Philippa', 'Solis'),
};

/** What marks a closing talk after a refusal. Two at Outpost III are older than the rest and say it their way. */
const AFTER_REFUSAL = /functional[\s\S]*Sector (V|Five)|Sector (V|Five)[\s\S]*functional/i;
const OLDER: Readonly<Record<string, RegExp>> = {
  '2 proptable': /Everything's stopped, K-04, and the steel's still sharp/,
  '2 dubbing': /No twenty-eight hertz, no rain out of the ceiling/,
};

const find = <T extends HTMLElement>(hud: HTMLElement, id: string) =>
  hud.querySelector<T>(`[data-testid="${id}"]`);
const talk = (hud: HTMLElement) => {
  const dialog = find(hud, 'story-dialog');
  return dialog && !dialog.hidden ? dialog : null;
};

async function visit({ game }: SavedGame, kind: StationKind): Promise<void> {
  const at = () => game.probe().stations.find((s) => s.kind === kind);
  const target = at();
  if (!target) throw new Error(`no ${kind}`);
  for (let n = 0; n < 400 && (at()?.dist ?? 0) >= 1.6; n++) {
    game.setActions({ moveTo: { x: target.x, z: target.z } });
    game.step(6);
  }
  game.setActions({ moveTo: null, interact: true });
  await game.frame();
  game.setActions({ interact: false });
  await game.frame();
}

/** Reads the open talk to its end, first answer each time. Returns all of its text. */
async function listen({ game, hud }: SavedGame): Promise<string> {
  let heard = '';
  for (let i = 0; i < 40; i++) {
    const dialog = talk(hud);
    if (!dialog) return heard;
    heard += ` ${dialog.textContent}`;
    const next = find(hud, 'story-continue') ?? find(hud, 'story-choice-0');
    if (!next) throw new Error(`the talk cannot go on: ${dialog.textContent}`);
    next.click();
    await game.frame();
    await game.frame();
  }
  throw new Error('the talk does not end');
}

/** What the player can use now: the station's own panel, or the service of an operator. */
const opened = (hud: HTMLElement) =>
  [...hud.querySelectorAll<HTMLElement>('[role="dialog"], [data-testid="station-panel"]')].filter(
    (el) => el.dataset.testid !== 'story-dialog' && !el.hidden && el.getClientRects().length > 0,
  );

async function closeAll({ game, hud }: SavedGame): Promise<void> {
  for (let i = 0; i < 4 && opened(hud).length > 0; i++) {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await game.frame();
  }
}

/** `renewal` is the one ending after which it still rains and nobody quite remembers. */
test.each([
  [0, 'quiet'],
  [1, 'courtesy'],
  [2, 'audit'],
  [3, 'quiet'],
  [4, 'quiet'],
  [1, 'renewal'],
  [4, 'renewal'],
] as const)(
  'outpost at depth %i after "%s": seven closing talks, once each, then the station',
  async (depth, ending) => {
    const save = saveAt(depth, {
      cleared: 3,
      signed: true,
      level: 30,
      finaleBossDefeated: true,
      // The gates of Outposts III to V sign the way on first; this character has heard that.
      seenBeatIds: [`hub${depth + 1}_gate_all_zones_clear`],
    });
    await withSavedGame(save, storyWithEnding(ending), async (live) => {
      const { hud, sim } = live;
      expect(sim.level.theme).toBe('hub');
      for (const [i, kind] of STATIONS.entries()) {
        const who = CREW[depth]?.[i] ?? '';
        await visit(live, kind);
        expect(talk(hud), `${kind}: closing talk`).not.toBeNull();
        expect(opened(hud), `${kind}: nothing under the talk`).toEqual([]);
        const heard = await listen(live);
        expect(heard.toLowerCase(), kind).toContain(who.toLowerCase());
        // Only the refusals have ended Sector V. After the renewal nobody knows that it was ever dark.
        if (ending === 'renewal') {
          expect(heard, kind).toMatch(/functional/i);
          expect(heard, kind).not.toMatch(/Sector (V|Five)/);
        } else expect(heard, kind).toMatch(OLDER[`${depth} ${kind}`] ?? AFTER_REFUSAL);
        expect(opened(hud).length, `${kind}: opens after the talk`).toBeGreaterThan(0);
        await closeAll(live);
        expect(opened(hud), `${kind}: closed`).toEqual([]);

        await visit(live, kind);
        expect(talk(hud), `${kind}: heard once`).toBeNull();
        expect(opened(hud).length, `${kind}: opens at once`).toBeGreaterThan(0);
        await closeAll(live);
      }
    });
  },
  120_000,
);

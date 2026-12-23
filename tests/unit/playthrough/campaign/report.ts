/** Turns the rows of a campaign run into a table a person can read. */

import { gearText } from './bossGear';
import type { CampaignResult } from './campaign';
import type { ZoneRow } from './visit';

const minutes = (steps: number) => (steps / 3600).toFixed(1);
const seconds = (n: number | null) => (n === null ? 'none' : Math.round(n));
const percent = (share: number) => `${Math.round(share * 100)} %`;

/** The source that dealt the most damage including shields over all tries, with its share of all damage. */
function worstSource(row: ZoneRow): string {
  const sum = new Map<string, number>();
  for (const t of row.tries)
    for (const [name, lost] of Object.entries(t.lost)) sum.set(name, (sum.get(name) ?? 0) + lost);
  const all = [...sum.values()].reduce((a, b) => a + b, 0);
  const [name, lost] = [...sum].sort((a, b) => b[1] - a[1])[0] ?? ['none', 0];
  const absorbed = row.tries.reduce((n, t) => n + t.absorbed, 0);
  const total = `${all.toFixed(1)} x health, shield took ${percent(absorbed / Math.max(all, 1e-9))}`;
  return all > 0 ? `${name} ${percent(lost / all)} (${total})` : name;
}

/** Every floor boss that fell, over all tries. */
function floorBosses(row: ZoneRow): string {
  const fights = row.tries.flatMap((t) => t.bosses).filter((b) => !b.zoneBoss && b.dead);
  return fights.map((b) => Math.round(b.steps / 60)).join(', ') || 'none';
}

function tableRow(row: ZoneRow): string {
  const last = row.tries.at(-1);
  const boss = last?.bosses.findLast((fight) => fight.zoneBoss);
  const biggest = [...row.tries].sort((a, b) => b.biggest.share - a.biggest.share)[0]?.biggest;
  const count = (end: string) => row.tries.filter((t) => t.end === end).length;
  const steps = row.tries.reduce((n, t) => n + t.steps, 0);
  return `| ${[
    row.zone,
    `${row.levelIn} to ${row.levelOut}`,
    count('dead'),
    count('lost'),
    last?.end,
    minutes(last?.steps ?? 0),
    minutes(steps),
    boss?.dead ? Math.round(boss.steps / 60) : 'none',
    floorBosses(row),
    `${seconds(row.arena.skills)} / ${seconds(row.arena.weaponOnly)}`,
    boss ? gearText(boss.meeting) : 'none',
    worstSource(row),
    biggest?.share ? `${percent(biggest.share)}, ${biggest.source}` : 'none',
  ].join(' | ')} |`;
}

const HEAD = [
  'Zone',
  'Level',
  'Deaths',
  'Got lost',
  'Last try',
  'Last try (min)',
  'All tries (min)',
  'Zone boss (s)',
  'Floor bosses (s)',
  'Boss in arena (s): skills / weapon only',
  'Gear at the boss',
  'Most damage from',
  'Largest health loss from one hit (share of max health)',
];

export function campaignTable(result: CampaignResult, commit: string): string {
  const steps = (rows: readonly ZoneRow[]) => rows.flatMap((r) => r.tries).reduce((n, t) => n + t.steps, 0);
  const repeats = result.rows.filter((r) => r.zone.endsWith(' again'));
  const from = repeats[0]?.levelIn;
  return [
    `Seed ${result.seed}, ${result.weapon}, commit ${commit}`,
    '',
    `| ${HEAD.join(' | ')} |`,
    `|${HEAD.map(() => '---').join('|')}|`,
    ...result.rows.map(tableRow),
    ...result.rows.flatMap((row) =>
      row.tries.flatMap((t, i) =>
        t.finaleTicks
          ? [
              '',
              `Finale attempt ${i + 1} (${t.end}), operatives / opening / rings / fold in seconds — ${t.finaleTicks.map((n) => (n / 60).toFixed(1)).join(' / ')}.`,
            ]
          : [],
      ),
    ),
    '',
    `Time in zones: ${minutes(steps(result.rows))} min.`,
    repeats.length > 0
      ? `Repeats: ${repeats.length}, from level ${from} to ${repeats.at(-1)?.levelOut}, ${minutes(steps(repeats))} min.`
      : 'Repeats: none.',
    result.stopped ? `Stopped early: ${result.stopped}.` : 'The campaign was played to the end.',
  ].join('\n');
}

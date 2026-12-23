/** Combine the JSON records produced by campaign.measure.test.ts. Run with Node and one path per run. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CampaignResult } from './campaign';
import type { BossFight } from './record';
import type { ZoneRow } from './visit';

type Measurement = CampaignResult & { commit: string };

function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return ((sorted[mid] ?? 0) + (sorted[Math.floor((sorted.length - 1) / 2)] ?? 0)) / 2;
}

function zoneLine(zone: string, rows: ZoneRow[]): string {
  const tries = rows.flatMap((row) => row.tries);
  const fights = tries.flatMap((t) => t.bosses).filter((b) => b.zoneBoss && b.dead);
  const minutes = rows.map((row) => row.tries.reduce((sum, t) => sum + t.steps, 0) / 3600);
  const bySource = new Map<string, number>();
  let total = 0;
  for (const t of tries) {
    for (const [name, damage] of Object.entries(t.lost)) {
      bySource.set(name, (bySource.get(name) ?? 0) + damage);
      total += damage;
    }
  }
  const [name, damage] = [...bySource].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
  const count = (end: string) => tries.filter((t) => t.end === end).length;
  const levels = [...new Set(rows.map((r) => r.levelIn))].sort((a, b) => a - b);
  const top = Math.max(...tries.map((t) => t.biggest.share));
  return `| ${[
    zone,
    levels.join(', '),
    `${count('clear')}/${rows.length}`,
    count('dead'),
    count('lost'),
    median(minutes).toFixed(1),
    fights.length ? Math.round(median(fights.map((b) => b.steps / 60))) : '—',
    total ? `${name} (${Math.round((100 * damage) / total)}%)` : '—',
    `${(top * 100).toFixed(1)}%`,
  ].join(' | ')} |`;
}

interface Pair {
  first: BossFight;
  repeat: BossFight;
}

/** Match by character and visit number. A second repeat still compares with the original clear. */
function repeatLines(runs: Measurement[]): string[] {
  const groups = new Map<string, Pair[]>();
  for (const { rows } of runs) {
    const originals = new Map<string, BossFight>();
    const visits = new Map<string, number>();
    for (const row of rows) {
      const clear = row.tries.at(-1);
      if (clear?.end !== 'clear') continue;
      const fight = clear.bosses.findLast((b) => b.zoneBoss && b.dead);
      if (!row.zone.endsWith(' again')) {
        if (fight) originals.set(row.zone, fight);
        continue;
      }
      const zone = row.zone.slice(0, -' again'.length);
      const first = originals.get(zone);
      if (!first || !fight) throw new Error(`Missing first clear or repeat boss in ${zone}`);
      const visit = (visits.get(zone) ?? 0) + 1;
      visits.set(zone, visit);
      const key = `${zone} | ${visit}`;
      const pairs = groups.get(key) ?? [];
      pairs.push({ first, repeat: fight });
      groups.set(key, pairs);
    }
  }
  if (!groups.size) return [];
  const lines = [
    '',
    '| Zone | Repeat | Pairs | First (s) | Repeat (s) | Faster | Repeat under 60 s | Player level | Boss HP changed |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|',
  ];
  for (const [key, pairs] of groups) {
    const seconds = (side: keyof Pair) => median(pairs.map((p) => p[side].steps / 60)).toFixed(1);
    const level = (side: keyof Pair) => median(pairs.map((p) => p[side].meeting.playerLevel));
    const share = (check: (pair: Pair) => boolean) => `${pairs.filter(check).length}/${pairs.length}`;
    lines.push(
      `| ${[
        key,
        pairs.length,
        seconds('first'),
        seconds('repeat'),
        share((p) => p.repeat.steps < p.first.steps),
        share((p) => p.repeat.steps < 3600),
        `${level('first')} → ${level('repeat')}`,
        share((p) => p.repeat.meeting.bossHealth !== p.first.meeting.bossHealth),
      ].join(' | ')} |`,
    );
  }
  return lines;
}

export function campaignBatch(runs: Measurement[]): string {
  if (!runs.length) throw new Error('Empty campaign batch');
  const seen = new Set<string>();
  const zones = new Map<string, ZoneRow[]>();
  const lines = [
    '| Seed | Weapon | Deaths | Lost | Repeats | Minutes | Result |',
    '|---:|---|---:|---:|---:|---:|---|',
  ];
  // Start with the longest route so a stopped run cannot change zone order.
  for (const run of runs.toSorted((a, b) => b.rows.length - a.rows.length)) {
    const key = `${run.seed}-${run.weapon}`;
    if (seen.has(key)) throw new Error(`Duplicate run ${key}`);
    seen.add(key);
    if (!run.commit || run.commit === 'unknown' || run.commit !== runs[0]?.commit)
      throw new Error('Missing or mixed revision');
    if (run.stopped === 'still running') throw new Error(`${key} is still running`);
    const last = run.rows.at(-1);
    if (!run.stopped && (last?.zone !== 'wet_room_finale' || last.tries.at(-1)?.end !== 'clear')) {
      throw new Error(`Missing finale clear in ${key}`);
    }
    const visited = new Set<string>();
    const tries = run.rows.flatMap((row) => row.tries);
    if (tries.some((t) => t.bosses.some((b) => typeof b.zoneBoss !== 'boolean')))
      throw new Error('Missing zone boss classification');
    const repeats = run.rows.filter((row) => row.zone.endsWith(' again'));
    for (const row of run.rows) {
      if (row.zone.endsWith(' again')) continue;
      if (visited.has(row.zone)) throw new Error(`Duplicate zone ${row.zone} in ${key}`);
      visited.add(row.zone);
      if (!row.tries.length) throw new Error(`Missing attempts in ${row.zone}`);
      const group = zones.get(row.zone) ?? [];
      group.push(row);
      zones.set(row.zone, group);
    }
    const minutes = tries.reduce((sum, t) => sum + t.steps, 0) / 3600;
    const deaths = tries.filter((t) => t.end === 'dead').length;
    const lost = tries.filter((t) => t.end === 'lost').length;
    const fields = [
      run.seed,
      run.weapon,
      deaths,
      lost,
      repeats.length,
      minutes.toFixed(1),
      run.stopped ?? 'Finished',
    ];
    lines.push(`| ${fields.join(' | ')} |`);
  }
  return [
    `Revision \`${runs[0]?.commit}\` · ${runs.length} campaigns`,
    '',
    ...lines,
    '',
    '| Zone | Entry level | Cleared | Deaths | Lost | Minutes | Boss (s) | Most damage including shields | Largest HP hit |',
    '|---|---|---:|---:|---:|---:|---:|---|---:|',
    ...[...zones].map(([zone, rows]) => zoneLine(zone, rows)),
    ...repeatLines(runs),
  ].join('\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(campaignBatch(process.argv.slice(2).map((file) => JSON.parse(readFileSync(file, 'utf8')))));
}

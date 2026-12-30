/** Tables and gates of the rarity measurement (`scripts/rarity-sim.ts`). Pure: rows in, Markdown out. */
import type { Slice } from '../../tests/unit/playthrough/scaling/rarity/slice.ts';

type Fight = Slice['fights'][number] & { weapon: string; seed: number };
type Gear = Slice['gear'][number] & { weapon: string; seed: number };

export interface Gate {
  readonly name: string;
  readonly pass: boolean;
  readonly detail: string;
}

/** The limits of openspec/changes/archive/2026-12-30-rarity-roles/design.md. */
export const GATES = {
  /** Boss time: median of the same fights with both tables, away from 1 by at most this. */
  bossTime: 0.05,
  /** Survival: percentage points the share of won fights may fall. */
  survival: 5,
  /** Useful finds: about one in ten overall. */
  upgradesFrom: 0.08,
  upgradesTo: 0.12,
} as const;

/** Upper character levels of the bands; the campaign ends at 27 and the last band is the push to 30. */
export const BANDS = [
  { name: '1-7', to: 7 },
  { name: '8-16', to: 16 },
  { name: '17-24', to: 24 },
  { name: '25-30', to: 30 },
] as const;

export function median(values: readonly number[]): number {
  const v = [...values].sort((a, b) => a - b);
  const mid = v.length >> 1;
  if (v.length === 0) return Number.NaN;
  return v.length % 2 ? (v[mid] as number) : ((v[mid - 1] as number) + (v[mid] as number)) / 2;
}

const bandOf = (level: number): string => (BANDS.find((b) => level <= b.to) ?? BANDS[3]).name;
const pct = (v: number): string => (Number.isNaN(v) ? '-' : `${(100 * v).toFixed(1)} %`);
const fixed = (v: number, n = 0): string => (Number.isNaN(v) ? '-' : v.toFixed(n));
const table = (head: string[], rows: string[][]): string =>
  [head, head.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');
const unique = <T>(values: readonly T[]): T[] => [...new Set(values)];

const keyOf = (f: Fight | Gear): string => `${f.weapon}:${f.seed}:${f.calibration}:${f.zone}:${f.level}`;

/** Ratios to the fight with the same seed, weapon, calibration and boss in the baseline. */
export function pairedRatios<T extends Fight | Gear>(
  fights: readonly T[],
  arm: string,
  base: string,
  read: (f: T) => number,
): { fight: T; ratio: number }[] {
  const before = new Map(fights.filter((f) => f.arm === base).map((f) => [keyOf(f), f]));
  return fights
    .filter((f) => f.arm === arm)
    .flatMap((fight) => {
      const b = before.get(keyOf(fight));
      return b ? [{ fight, ratio: read(fight) / read(b) }] : [];
    });
}

const seconds = (f: Fight): number => f.timed.seconds;
const won = (fights: readonly Fight[]): number =>
  fights.filter((f) => f.mortal.result === 'won').length / fights.length;
const share = (gear: readonly Gear[]): number =>
  gear.reduce((n, g) => n + g.upgrades, 0) / gear.reduce((n, g) => n + g.drops, 0);

export function bossTable(fights: readonly Fight[], arm: string): string {
  const mine = fights.filter((f) => f.arm === arm);
  const rows = BANDS.flatMap(({ name }) =>
    unique(mine.map((f) => f.weapon)).map((weapon) => {
      const cell = mine.filter((f) => f.weapon === weapon && bandOf(f.level) === name);
      const at = (c: number) => cell.filter((f) => f.calibration === c);
      const cols = [0, 7, 15].flatMap((c) => [
        fixed(median(at(c).map(seconds))),
        pct(won(at(c))),
        fixed(median(at(c).map((f) => f.mortal.lost)), 2),
      ]);
      return [name, weapon, String(at(0).length), ...cols];
    }),
  );
  const head = [0, 7, 15].flatMap((c) => [`+${c} time (s)`, `+${c} won`, `+${c} health lost`]);
  return table(['Level', 'Weapon', 'Fights', ...head], rows);
}

export function gearTable(gear: readonly Gear[], arm: string): string {
  const mine = gear.filter((g) => g.arm === arm);
  const rows = BANDS.flatMap(({ name }) =>
    unique(mine.map((g) => g.weapon)).map((weapon) => {
      const cell = mine.filter((g) => g.weapon === weapon && bandOf(g.level) === name);
      const at = (c: number) => cell.filter((g) => g.calibration === c);
      const runs = unique(cell.map((g) => g.seed)).length;
      const drops = at(0).reduce((n, g) => n + g.drops, 0) / runs;
      return [name, weapon, fixed(drops), ...[0, 7, 15].map((c) => pct(share(at(c))))];
    }),
  );
  return table(['Level', 'Weapon', 'Finds per run', 'Useful, worn +0', 'worn +7', 'worn +15'], rows);
}

/** How often a find of a rarity is put on. */
export function tierTable(gear: readonly Gear[], arms: readonly string[]): string {
  const rows = arms.flatMap((arm) =>
    [0, 7, 15].map((c) => {
      const mine = gear.filter((g) => g.arm === arm && g.calibration === c);
      const cells = ([1, 2, 3, 4, 5, 6] as const).map((t) => {
        const drops = mine.reduce((n, g) => n + g.byTier[t].drops, 0);
        const ups = mine.reduce((n, g) => n + g.byTier[t].upgrades, 0);
        return drops ? `${pct(ups / drops)} (${drops})` : '-';
      });
      return [arm, `+${c}`, ...cells];
    }),
  );
  return table(['Table', 'Worn', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6'], rows);
}

export function ratioTable(
  fights: readonly Fight[],
  gear: readonly Gear[],
  arm: string,
  base = 'current',
): string {
  const mid = <T extends Fight | Gear>(rows: readonly T[], c: number, band: string, read: (r: T) => number) =>
    median(
      pairedRatios(rows, arm, base, read)
        .filter((r) => r.fight.calibration === c && bandOf(r.fight.level) === band)
        .map((r) => r.ratio),
    );
  const rows = BANDS.map(({ name }) => [
    name,
    ...[0, 7, 15].flatMap((c) => [
      fixed(mid(fights, c, name, seconds), 3),
      fixed(
        mid(gear, c, name, (g) => g.dps),
        3,
      ),
      fixed(
        mid(gear, c, name, (g) => g.toughness),
        3,
      ),
    ]),
  ]);
  const head = [0, 7, 15].flatMap((c) => [`+${c} time`, `+${c} sheet DPS`, `+${c} toughness`]);
  return table(['Level', ...head], rows);
}

export function gates(slices: readonly Slice[], arm: string, base = 'current'): Gate[] {
  const { fights, gear } = flatten(slices);
  const out: Gate[] = [];
  for (const c of [0, 7, 15]) {
    const ratios = pairedRatios(fights, arm, base, seconds).filter((r) => r.fight.calibration === c);
    const bands = BANDS.map(({ name }) => ({
      name,
      mid: median(ratios.filter((r) => bandOf(r.fight.level) === name).map((r) => r.ratio)),
    }));
    const all = median(ratios.map((r) => r.ratio));
    const ok = (v: number) => Math.abs(v - 1) <= GATES.bossTime;
    out.push({
      name: `Boss time at +${c}, all levels`,
      pass: ok(all),
      detail: `median ratio ${all.toFixed(3)} over ${ratios.length} fights`,
    });
    out.push({
      name: `Boss time at +${c}, each level band`,
      pass: bands.every((b) => ok(b.mid)),
      detail: bands.map((b) => `${b.name}: ${b.mid.toFixed(3)}`).join(', '),
    });
    const at = (a: string) => won(fights.filter((f) => f.arm === a && f.calibration === c));
    out.push({
      name: `Survival at +${c}`,
      pass: 100 * (at(base) - at(arm)) <= GATES.survival,
      detail: `won ${pct(at(arm))}, before ${pct(at(base))}`,
    });
  }
  const worn = gear.filter((g) => g.arm === arm && g.calibration === 0);
  const all = share(worn);
  const early = share(worn.filter((g) => g.level <= 16));
  const late = share(worn.filter((g) => g.level > 16));
  out.push({
    name: 'Useful finds, about one in ten',
    pass: all >= GATES.upgradesFrom && all <= GATES.upgradesTo,
    detail: pct(all),
  });
  out.push({
    name: 'Useful finds, more early than late',
    pass: early > late,
    detail: `${pct(early)} up to level 16, ${pct(late)} after`,
  });
  return out;
}

export function flatten(slices: readonly Slice[]): { fights: Fight[]; gear: Gear[] } {
  const tag = ({ weapon, seed }: Slice) => ({ weapon, seed });
  return {
    fights: slices.flatMap((s) => s.fights.map((f) => ({ ...f, ...tag(s) }))),
    gear: slices.flatMap((s) => s.gear.map((g) => ({ ...g, ...tag(s) }))),
  };
}

export function report(slices: readonly Slice[]): string {
  const { fights, gear } = flatten(slices);
  const arms = unique(gear.map((g) => g.arm));
  const parts = arms.flatMap((arm) => [
    ...(fights.length ? [`### Bosses, table "${arm}"`, bossTable(fights, arm)] : []),
    `### Finds, table "${arm}"`,
    gearTable(gear, arm),
  ]);
  parts.push('### Useful finds by rarity (finds in brackets)', tierTable(gear, arms));
  if (arms.includes('current'))
    for (const arm of arms.filter((a) => a !== 'current'))
      parts.push(
        `### "${arm}" against "current", median of paired fights`,
        ratioTable(fights, gear, arm),
        `### Gates of "${arm}"`,
        table(
          ['Gate', 'Result', 'Measured'],
          gates(slices, arm).map((g) => [g.name, g.pass ? 'pass' : 'FAIL', g.detail]),
        ),
      );
  return parts.join('\n\n');
}

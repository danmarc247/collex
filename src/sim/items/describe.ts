import { AFFIX_BY_ID } from './affixes';
import { EFFECT_TEXT, STAT_LABEL, STRINGS } from './flavor';
import { overclockOf } from './overclocks.data';
import { paradoxSpec } from './paradoxDownsides';
import { calibratedStats, DETECTION_METRES } from './stats';
import { TIER_NAMES } from './tuning';
import { type Affix, type Item, STAT_KEYS, type StatKey } from './types';

const FLAT: readonly StatKey[] = ['damage', 'armor', 'retention', 'caffeine', 'detection'];

function round(v: number): number {
  return Math.round(v * 10) / 10;
}

/** Metres of pickup reach that `v` points of UI Clarity give, signed. */
function reach(v: number): string {
  const metres = Math.round(v * DETECTION_METRES * 100) / 100;
  return `${metres > 0 ? '+' : ''}${metres}`;
}

function statLine(key: StatKey, v: number): string {
  const shown = round(v);
  const sign = shown > 0 ? '+' : '';
  if (key === 'detection') return `${sign}${shown} ${STAT_LABEL[key]} (${reach(v)} m pickup reach)`;
  return FLAT.includes(key) ? `${sign}${shown} ${STAT_LABEL[key]}` : `${sign}${shown}% ${STAT_LABEL[key]}`;
}

/** Text of one affix with its rolled value, conditions and the price of a paradox affix included. */
export function affixText(af: Affix): string {
  const def = AFFIX_BY_ID.get(af.id);
  const text = def
    ? def.text.replace('{v}', String(af.value)).replace('{m}', reach(af.value))
    : statLine(af.stat, af.value);
  const spec = paradoxSpec(af.id);
  const both = spec ? `${spec.name}: ${text}, ${spec.doubleEdged.downsideSummary}` : text;
  return af.paradox ? `${both} ${STRINGS.paradox}` : both;
}

/** Tooltip text: base stats (calibrated), affixes, effects, calibration and sockets. */
export function describeItem(item: Item): {
  title: string;
  tierName: string;
  lines: string[];
  /** Index of the first affix in `lines`; one line per affix, in item order. */
  affixesFrom: number;
  flavor: string;
} {
  const lines: string[] = [];
  if (item.kind === 'prop') {
    lines.push(STRINGS.brickLine);
  } else {
    const base = calibratedStats(item);
    for (const k of STAT_KEYS) {
      const v = base[k];
      if (v === undefined) continue;
      if (
        (k === 'armor' || k === 'retention') &&
        item.kind !== 'weapon' &&
        item.kind !== 'lens' &&
        item.kind !== 'cue'
      ) {
        lines.push(`${round(v)} Base ${STAT_LABEL[k]}`);
      } else lines.push(k === 'damage' ? `${round(v)} Damage` : statLine(k, v));
    }
  }
  const affixesFrom = lines.length;
  for (const af of item.affixes) lines.push(affixText(af));
  for (const e of item.effects) lines.push(EFFECT_TEXT[e] ?? e);
  if (item.calibration > 0) lines.push(STRINGS.calibration.replace('{n}', String(item.calibration)));
  if (item.tier === 6 && item.sockets) {
    for (const gem of [item.sockets.lens, item.sockets.cue])
      if (gem) lines.push(`${gem.name} · Inactive. Recover at the Optics Bench.`);
  } else if (item.sockets) {
    lines.push(STRINGS.lensSocket.replace('{v}', item.sockets.lens?.name ?? STRINGS.empty));
    lines.push(STRINGS.cueSocket.replace('{v}', item.sockets.cue?.name ?? STRINGS.empty));
    for (const gem of [item.sockets.lens, item.sockets.cue]) {
      if (gem) for (const e of gem.effects) lines.push(EFFECT_TEXT[e] ?? e);
    }
  }
  const forced = overclockOf(item);
  if (forced) lines.push(`Overclock · ${forced.name}: ${forced.text}, ${forced.down.text}`);
  return { title: item.name, tierName: TIER_NAMES[item.tier], lines, affixesFrom, flavor: item.flavor };
}

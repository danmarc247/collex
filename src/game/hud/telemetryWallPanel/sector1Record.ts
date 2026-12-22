/** Neutralized rares, the fastest extraction and the boss plaques of Sector 01. */

import {
  formatTicksAsShiftDuration,
  type HubTelemetryWall,
  SECTOR_01_ZONE_IDS,
  type Sector01ZoneId,
} from '../../../sim/npc/hubProgression';
import { h, setAttr, setText, toggleClass } from '../dom';
import { SECTOR_01_ZONE_DIRECTORY, TELEMETRY_WALL_BOSS_NAME } from './directory.data';
import { formatRaresValue } from './record';

interface BossEntryRef {
  readonly id: Sector01ZoneId;
  readonly root: HTMLElement;
  readonly status: HTMLElement;
}

export function createSector1Record() {
  const raresValueEl = h('div', {
    class: 'twp-stat-value',
    'data-testid': 'telemetry-wall-rares',
    text: '00',
  });
  const raresCard = h(
    'div',
    { class: 'twp-stat-card', 'data-testid': 'telemetry-wall-rares-card' },
    h('div', { class: 'twp-stat-label', text: 'NEUTRALIZED RARES' }),
    raresValueEl,
    h('div', { class: 'twp-stat-sub', text: 'HIGH-THREAT SPECIMENS LOGGED' }),
  );

  const extractionDurationEl = h('div', {
    class: 'twp-stat-value',
    'data-testid': 'telemetry-wall-extraction-duration',
    text: '--:--.--',
  });
  const extractionTicksEl = h('div', {
    class: 'twp-stat-sub',
    'data-testid': 'telemetry-wall-extraction-ticks',
    text: 'NO EXTRACTION LOGGED',
  });
  const extractionCard = h(
    'div',
    { class: 'twp-stat-card', 'data-testid': 'telemetry-wall-extraction-card' },
    h('div', { class: 'twp-stat-label', text: 'FASTEST EXTRACTION' }),
    extractionDurationEl,
    extractionTicksEl,
  );

  const bossStatusEl = h('span', {
    class: 'twp-boss-status',
    'data-testid': 'telemetry-wall-boss-status',
    text: 'PENDING',
  });
  const bossNameEl = h('div', {
    class: 'twp-boss-name',
    'data-testid': 'telemetry-wall-boss-name',
    text: TELEMETRY_WALL_BOSS_NAME,
  });
  const bossDetailEl = h('div', {
    class: 'twp-boss-detail',
    'data-testid': 'telemetry-wall-boss-detail',
    text: 'SECTOR 01 BOSS PLAQUES // CONTAINMENT UNCLEARED',
  });
  const bossEntries: BossEntryRef[] = SECTOR_01_ZONE_IDS.map((zoneId) => {
    const meta = SECTOR_01_ZONE_DIRECTORY[zoneId];
    const status = h('span', {
      class: 'twp-boss-entry-badge',
      'data-testid': `telemetry-wall-boss-status-${zoneId}`,
      text: 'PENDING',
    });
    const entry = h(
      'li',
      {
        class: 'twp-boss-entry is-pending',
        'data-testid': `telemetry-wall-boss-${zoneId}`,
        'data-defeated': 'false',
      },
      h(
        'div',
        { class: 'twp-boss-entry-top' },
        h('span', { class: 'twp-boss-entry-zone', text: `${meta.code} · ${meta.label}` }),
        status,
      ),
      h('div', { class: 'twp-boss-entry-name', text: meta.bossName }),
    );
    return { id: zoneId, root: entry, status };
  });
  const bossPlaqueEl = h(
    'div',
    {
      class: 'twp-boss-plaque is-pending',
      'data-testid': 'telemetry-wall-boss-plaque',
      'data-defeated': 'false',
    },
    h(
      'div',
      { class: 'twp-boss-top' },
      h('span', { class: 'twp-boss-kicker', text: 'SECTOR 01 BOSS PLAQUES' }),
      bossStatusEl,
    ),
    bossNameEl,
    bossDetailEl,
    h(
      'ul',
      { class: 'twp-boss-roster', 'data-testid': 'telemetry-wall-boss-roster' },
      ...bossEntries.map((b) => b.root),
    ),
  );

  const metricsSection = h(
    'section',
    { class: 'twp-section', 'aria-labelledby': 'twp-metrics-heading' },
    h(
      'div',
      { class: 'twp-section-head' },
      h('h3', {
        class: 'twp-section-title',
        id: 'twp-metrics-heading',
        text: 'COMBAT & EXTRACTION RECORD',
      }),
    ),
    h('div', { class: 'twp-metrics-grid' }, raresCard, extractionCard, bossPlaqueEl),
  );

  return {
    el: metricsSection,
    update(wall: HubTelemetryWall | null | undefined, clearedSet: ReadonlySet<Sector01ZoneId>): void {
      setText(raresValueEl, formatRaresValue(wall?.raresNeutralized));

      const ticks = wall?.fastestExtractionTicks;
      if (typeof ticks === 'number' && Number.isFinite(ticks) && ticks >= 0) {
        const cleanTicks = Math.floor(ticks);
        setText(extractionDurationEl, formatTicksAsShiftDuration(cleanTicks));
        setText(extractionTicksEl, `${cleanTicks} TICKS`);
      } else {
        setText(extractionDurationEl, '--:--.--');
        setText(extractionTicksEl, 'NO EXTRACTION LOGGED');
      }

      const bossDefeated = Boolean(wall?.bossDefeated);
      toggleClass(bossPlaqueEl, 'is-neutralized', bossDefeated);
      toggleClass(bossPlaqueEl, 'is-pending', !bossDefeated);
      setAttr(bossPlaqueEl, 'data-defeated', bossDefeated ? 'true' : 'false');
      setText(bossStatusEl, bossDefeated ? 'NEUTRALIZED' : 'PENDING');
      setText(bossNameEl, TELEMETRY_WALL_BOSS_NAME);
      setText(
        bossDetailEl,
        bossDefeated
          ? 'SECTOR 01 BOSS PLAQUES // PERMANENT RECORD LOGGED'
          : 'SECTOR 01 BOSS PLAQUES // CONTAINMENT UNCLEARED',
      );
      for (const entry of bossEntries) {
        const zoneDefeated = bossDefeated || clearedSet.has(entry.id);
        toggleClass(entry.root, 'is-neutralized', zoneDefeated);
        toggleClass(entry.root, 'is-pending', !zoneDefeated);
        setAttr(entry.root, 'data-defeated', zoneDefeated ? 'true' : 'false');
        setText(entry.status, zoneDefeated ? 'NEUTRALIZED' : 'PENDING');
      }
    },
  };
}

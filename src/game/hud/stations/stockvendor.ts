/** Gaffer and Script Supervisor: stock list, Outpost II heat-shield calibration & Foundry telemetry. */
import { h } from '../dom';
import { offer } from '../prices';
import { STR } from '../strings';
import {
  offerButton,
  priceTag,
  refusalLine,
  type StationCtx,
  section,
  stockList,
  stockPreview,
} from './common';

const HEAT_SHIELD_TIERS: readonly {
  readonly tier: 1 | 2 | 3;
  readonly label: string;
  readonly cost: number;
  readonly note: string;
}[] = [
  {
    tier: 1,
    label: 'MK-I SODIUM BAFFLE',
    cost: 45,
    note: '25% Thermal Res · 20% Vent Mitigation · 20 Charge',
  },
  {
    tier: 2,
    label: 'MK-II FERRO-CERAMIC SHIELD',
    cost: 95,
    note: '45% Thermal Res · 40% Vent Mitigation · 40 Charge',
  },
  {
    tier: 3,
    label: 'MK-III CRUCIBLE CONTAINMENT',
    cost: 165,
    note: '65% Thermal Res · 60% Vent Mitigation · 65 Charge',
  },
];

export function buildGaffer(c: StationCtx): HTMLElement[] {
  const { s, intents } = c;
  const sections: HTMLElement[] = [];

  if (s.depth === 1 || s.outpost2) {
    const restockTier = s.outpost2?.restockTier ?? 1;
    const activeTier = s.sector2?.heatShieldTier ?? 0;
    const activeCharge = Math.ceil(s.sector2?.heatShieldCharge ?? 0);
    const activeMax = Math.ceil(s.sector2?.heatShieldMaxCharge ?? 0);
    const statusRow = h(
      'div',
      { class: 'row', 'data-testid': 'outpost2-heat-shield-status' },
      h(
        'div',
        { class: 'row-main' },
        h('span', {
          class: 'row-name',
          text:
            activeTier > 0
              ? `ACTIVE SHIELD: MK-${'I'.repeat(activeTier)} (${activeCharge}/${activeMax} CHARGE)`
              : 'ACTIVE SHIELD: UNCALIBRATED',
        }),
        h('span', {
          class: 'row-extra',
          text: `Outpost II Restock Tier ${restockTier} permits calibration up to MK-${'I'.repeat(restockTier)}.`,
        }),
      ),
    );
    const list = h('ul', { class: 'rows', 'data-testid': 'outpost2-heat-shield-tiers' });
    for (const spec of HEAT_SHIELD_TIERS) {
      const tierOk = restockTier >= spec.tier;
      const o = offer(s, { scrip: spec.cost }, tierOk ? null : `Needs Restock Tier ${spec.tier}`);
      const btn = offerButton(
        c,
        STR.actions.calibrate,
        o,
        () => intents.command({ type: 'outpost2_calibrate_shield', tier: spec.tier }),
        {
          key: `outpost2:calibrate-shield:${spec.tier}`,
          testid: `outpost2-calibrate-shield-${spec.tier}`,
          label: `Calibrate ${spec.label}`,
        },
      );
      list.append(
        h(
          'li',
          { class: 'row' },
          h(
            'div',
            { class: 'row-main' },
            h('span', { class: 'row-name', text: spec.label }),
            h('span', { class: 'row-extra', text: spec.note }),
            refusalLine(o),
          ),
          h('div', { class: 'row-actions' }, priceTag(spec.cost, 'scrip'), btn),
        ),
      );
    }
    const shieldSec = section(STR.outpost2.sectionShield, statusRow, list);
    shieldSec.setAttribute('data-testid', 'outpost2-heat-shield-section');
    sections.push(shieldSec);
  }

  sections.push(stockSection(c, 'gaffer'));
  return sections;
}

export function buildSupervisor(c: StationCtx): HTMLElement[] {
  const t = c.s.telemetry;
  const log = h('dl', { class: 'telemetry', 'data-testid': 'telemetry-log' });
  const row = (k: string, v: string | number) =>
    log.append(h('dt', { text: k }), h('dd', { text: String(v) }));
  row(STR.supervisor.deaths, t.deaths);
  row(STR.supervisor.fellFor, t.fellFor);
  row(STR.supervisor.sectors, t.sectorsCleared);

  if (c.s.outpost2) {
    const z = c.s.outpost2.zoneClearances;
    row('Sodium Lightbox', z.sodium_lightbox.toUpperCase());
    row('Ferrofluid Forge', z.ferrofluid_forge.toUpperCase());
    row('Amber Dew', z.amber_dew.toUpperCase());
    row('Cobalt Leviathan', c.s.outpost2.capstoneDefeated ? 'NEUTRALIZED' : 'ACTIVE');
  }

  return [stockSection(c, 'supervisor'), section(STR.supervisor.log, log)];
}

function stockSection(c: StationCtx, kind: 'gaffer' | 'supervisor') {
  const { visible, expand } = stockPreview(c, kind, c.s.stock[kind]);
  return section('STOCK', stockList(c, kind, visible), expand);
}

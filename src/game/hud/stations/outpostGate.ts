/** Gate panel of Outposts II to V: the Zones of the Sector, the way onward or the finale, and the ways back. */
import { FINALE_PLACE } from '../../../sim/level';
import { FINALE, type FinaleGateCondition, type GateZone } from '../../../sim/systems';
import type { OutpostGateState, OutpostGateWay } from '../../contracts/outpostGate';
import { h } from '../dom';
import { keyHints } from '../keyHints';
import { STR } from '../strings';
import { type StationCtx, section } from './common';

const NOT_SIGNED = 'The Sector is clear. The operator of this gate still has to sign the transfer.';

export function zoneBadge(z: Pick<GateZone, 'status' | 'unlocked' | 'nextFloor'>): string {
  if (z.status === 'cleared') return 'CLEARED';
  if (!z.unlocked) return 'LOCKED';
  if (z.nextFloor > 1) return `RESUME FLOOR ${z.nextFloor}`;
  return z.status === 'in_progress' ? 'IN PROGRESS' : 'READY';
}

const note = (text: string): HTMLElement => h('p', { class: 'best-depth', text });

function wayButton({ ui, intents }: StationCtx, verb: string, way: OutpostGateWay): HTMLButtonElement {
  // The first outpost is called Outpost-04 everywhere a player reads it.
  const name = way.label.replace(/^OUTPOST I \/\//, 'OUTPOST-04').replace(' // ', ' ');
  return ui.button(
    `${verb} // ${name}`,
    () => intents.command({ type: 'travel_hub', hubId: way.hubId as 'hub_foundry' }),
    { key: `gate:hub:${way.hubId}`, testid: `gate-hub-${way.hubId}`, disabled: way.closed !== null },
  );
}

/** What still keeps the last gate shut: one line for the Zones, one for each other condition. */
export function finaleHints(gate: OutpostGateState): string[] {
  const { missing = [], story } = gate.finale ?? {};
  const left = gate.zones.filter((z) => missing.some((m) => m === z.id)).map((z) => z.label);
  const hints: Partial<Record<FinaleGateCondition, string>> = {
    level:
      left.length === 0
        ? `Reach level ${FINALE.gateLevel}. Replay any zone. Enemies match your level.`
        : `Reach level ${FINALE.gateLevel}.`,
    chapter15: 'Speak with the queue at this gate. It forms once you know enough.',
    knowledge: `Learn more from talks and logs: ${Math.floor(story?.knowledge ?? 0)} of ${FINALE.gateKnowledge}.`,
  };
  const zones = left.length > 0 ? [`Clear ${left.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`] : [];
  return [...zones, ...missing.flatMap((m) => hints[m] ?? [])];
}

export function buildOutpostGate(c: StationCtx, gate: OutpostGateState): HTMLElement[] {
  const { s, ui, intents } = c;
  const [sectorName = ''] = gate.sector.split(' — ');

  const zones = h('div', { class: 'gate', 'data-testid': `gate-sector${gate.depth + 1}-zones` });
  gate.zones.forEach((z, i) => {
    const number = String(gate.depth * 3 + i + 1).padStart(2, '0');
    zones.append(
      ui.button(
        `Z-${number} // ${z.label} (LV ${z.level} · ${z.floors} FLOORS) [${zoneBadge(z)}]`,
        () =>
          intents.command(
            gate.depth === 1
              ? { type: 'deploy_sector2_zone', zoneId: z.id as 'amber_dew' }
              : { type: 'deploy_zone', zoneId: z.id },
          ),
        { key: `gate:zone:${z.id}`, testid: `gate-zone-${z.id}`, cls: 'btn-big', disabled: !z.unlocked },
      ),
    );
  });
  const out = [section(gate.sector.replace(' — ', ' // '), zones)];

  if (gate.finale) {
    const { missing, story } = gate.finale;
    const last = h('div', { class: 'gate', 'data-testid': 'gate-last' });
    last.append(
      ui.button(
        `ENTER // ${FINALE_PLACE} (LV ${FINALE.gateLevel})`,
        () => intents.command({ type: 'deploy_finale', ...story }),
        { key: 'gate:finale', testid: 'gate-finale', cls: 'btn-big', disabled: missing.length > 0 },
      ),
      ...finaleHints(gate).map(note),
    );
    out.push(section('THE LAST GATE', last));
  }

  const transit = h('div', { class: 'gate', 'data-testid': 'gate-hub-transit' });
  if (gate.onward) {
    transit.append(wayButton(c, 'TRANSIT', gate.onward));
    if (gate.onward.closed === 'zones') {
      transit.append(note(`Clear all three zones of ${sectorName} to open the transit.`));
    } else if (gate.onward.closed === 'signature') transit.append(note(NOT_SIGNED));
  }
  transit.append(...gate.back.map((way) => wayButton(c, 'RETURN', way)));
  out.push(
    section(STR.gate.transitTitle, transit),
    note(`${STR.gate.cleared}: ${s.telemetry.sectorsCleared}`),
    note(STR.gate.atlasHint(keyHints(c.s.settings).of('worldMap'))),
  );
  return out;
}

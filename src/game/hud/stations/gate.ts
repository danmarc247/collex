/** Gate of Outpost-04: Sector I zones with their locks, and the way to Outpost II. */
import { h } from '../dom';
import { keyHints } from '../keyHints';
import { STR } from '../strings';
import { type StationCtx, section } from './common';
import { buildOutpostGate, zoneBadge } from './outpostGate';
import { buildPartnerPick } from './partnerPick';
import { buildReplayBoard } from './replayBoard';

export function buildGate(c: StationCtx): HTMLElement[] {
  const { s, ui, intents } = c;

  const board = [...buildReplayBoard(c), ...buildPartnerPick(c)];
  if (s.outpostGate) return [...board, ...buildOutpostGate(c, s.outpostGate)];

  const gate = s.sector1Gate;
  const zones = h('div', { class: 'gate', 'data-testid': 'gate-sector1-zones' });
  gate?.zones.forEach((z, i) => {
    zones.append(
      ui.button(
        `Z-0${i + 1} // ${z.label} (${z.floors} FLOORS) [${zoneBadge(z)}]`,
        () => intents.command({ type: 'deploy_sector1_zone', zoneId: z.id }),
        { key: `gate:sector1:${z.id}`, testid: `gate-zone-${z.id}`, cls: 'btn-big', disabled: !z.unlocked },
      ),
    );
  });
  const stage = s.onboardingStage ?? 3;
  const sections: HTMLElement[] = [...board, section(STR.gate.sector1Title, zones)];
  if (stage !== 1) {
    const transit = h('div', { class: 'gate', 'data-testid': 'gate-hub-transit' });
    transit.append(
      ui.button(STR.gate.outpost2, () => intents.command({ type: 'travel_hub', hubId: 'hub_foundry' }), {
        key: 'gate:hub:hub_foundry',
        testid: 'gate-hub-hub_foundry',
        disabled: !gate?.outpost2Open,
      }),
    );
    if (gate?.outpost2Reason)
      transit.append(h('p', { class: 'best-depth', text: STR.gate.outpost2Locked[gate.outpost2Reason] }));
    sections.push(section(STR.gate.transitTitle, transit));
  }
  sections.push(h('p', { class: 'best-depth', text: `${STR.gate.cleared}: ${s.telemetry.sectorsCleared}` }));
  if (stage !== 1) {
    sections.push(
      h('p', { class: 'best-depth', text: STR.gate.atlasHint(keyHints(s.settings).of('worldMap')) }),
    );
  }
  return sections;
}

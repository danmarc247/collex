/** Gate of Outpost-04: Sector I zones with their locks, and the way to Outpost II. */
import { h } from '../dom';
import { keyHints } from '../keyHints';
import { STR } from '../strings';
import { type StationCtx, section } from './common';
import { buildOutpostGate, zoneBadge } from './outpostGate';
import { buildPartnerPick } from './partnerPick';
import { buildReplayBoard } from './replayBoard';
import { sharedServices } from './sharedServices';

export function buildGate(c: StationCtx): HTMLElement[] {
  const { s, ui, intents } = c;

  const training = s.training ?? ((s.onboardingStage ?? 3) <= 1 ? 0 : 30);
  const board = training >= 25 ? buildReplayBoard(c) : [];
  if (training >= 26) board.push(...buildPartnerPick(c));
  if (s.replayBoard && s.onboardingStage === 3 && intents.openHubService) board.push(sharedServices(c));
  if (s.outpostGate) return [...board, ...buildOutpostGate(c, s.outpostGate)];

  const gate = s.sector1Gate;
  // Departure depends on the route, even if a player skipped the optional lessons.
  const firstTrip = training === 0 && !gate?.zones.some((z) => z.status === 'cleared') && !gate?.outpost2Open;
  const zones = h('div', { class: 'gate', 'data-testid': 'gate-sector1-zones' });
  gate?.zones.forEach((z, i) => {
    if (firstTrip && i !== 0) return;
    zones.append(
      ui.button(
        firstTrip ? `Enter ${z.label}` : `Z-0${i + 1} // ${z.label} (${z.floors} FLOORS) [${zoneBadge(z)}]`,
        () => intents.command({ type: 'deploy_sector1_zone', zoneId: z.id }),
        { key: `gate:sector1:${z.id}`, testid: `gate-zone-${z.id}`, cls: 'btn-big', disabled: !z.unlocked },
      ),
    );
  });
  if (firstTrip) return [zones];
  const stage = s.onboardingStage ?? 3;
  const sections: HTMLElement[] = [...board, section(STR.gate.sector1Title, zones)];
  if (gate?.outpost2Open || gate?.outpost2Reason === 'exit_lore' || (stage !== 1 && training >= 4)) {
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
  if (training >= 4)
    sections.push(
      h('p', { class: 'best-depth', text: `${STR.gate.cleared}: ${s.telemetry.sectorsCleared}` }),
    );
  if (stage !== 1 && training >= 4) {
    sections.push(
      h('p', { class: 'best-depth', text: STR.gate.atlasHint(keyHints(s.settings).of('worldMap')) }),
    );
  }
  return sections;
}

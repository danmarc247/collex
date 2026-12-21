/** Gate: Sector I zones with their locks, Outpost II Foundry zone deployment, and hub transit. */
import { h } from '../dom';
import { STR } from '../strings';
import { type StationCtx, section } from './common';

export function buildGate(c: StationCtx): HTMLElement[] {
  const { s, ui, intents } = c;

  if (s.depth === 1) {
    const clearances = s.outpost2?.zoneClearances;
    const sodiumCleared = clearances?.sodium_lightbox === 'cleared';
    const ferroCleared = clearances?.ferrofluid_forge === 'cleared';
    const amberCleared = clearances?.amber_dew === 'cleared';
    const allCleared = sodiumCleared && ferroCleared && amberCleared;

    const zoneWrap = h('div', { class: 'gate', 'data-testid': 'gate-sector2-zones' });
    for (const z of STR.gate.sector2Zones) {
      const unlocked =
        z.id === 'sodium_lightbox' ? true : z.id === 'ferrofluid_forge' ? sodiumCleared : ferroCleared;
      const status = clearances?.[z.id] ?? 'uncleared';
      const badge =
        status === 'cleared'
          ? 'CLEARED'
          : status === 'in_progress'
            ? 'IN PROGRESS'
            : unlocked
              ? 'READY'
              : 'LOCKED';
      zoneWrap.append(
        ui.button(
          `${z.label} [${badge}]`,
          () => intents.command({ type: 'deploy_sector2_zone', zoneId: z.id }),
          {
            key: `gate:sector2:${z.id}`,
            testid: `gate-zone-${z.id}`,
            cls: 'btn-big',
            disabled: !unlocked,
          },
        ),
      );
    }

    const transitWrap = h('div', { class: 'gate', 'data-testid': 'gate-hub-transit' });
    for (const hub of STR.gate.hubTransit) {
      const unlocked = hub.hubId === 'projection_sanctuary' || allCleared;
      transitWrap.append(
        ui.button(hub.label, () => intents.command({ type: 'travel_hub', hubId: hub.hubId }), {
          key: `gate:hub:${hub.hubId}`,
          testid: `gate-hub-${hub.hubId}`,
          disabled: !unlocked,
        }),
      );
    }

    return [
      section('SECTOR II // FOUNDRY ZONES', zoneWrap),
      section('OUTPOST TRANSIT', transitWrap),
      h('p', { class: 'best-depth', text: `${STR.gate.cleared}: ${s.telemetry.sectorsCleared}` }),
      h('p', { class: 'best-depth', text: STR.gate.atlasHint }),
    ];
  }

  const gate = s.sector1Gate;
  const zones = h('div', { class: 'gate', 'data-testid': 'gate-sector1-zones' });
  gate?.zones.forEach((z, i) => {
    const badge =
      z.status === 'cleared'
        ? 'CLEARED'
        : !z.unlocked
          ? 'LOCKED'
          : z.nextFloor > 1
            ? `RESUME FLOOR ${z.nextFloor}`
            : z.status === 'in_progress'
              ? 'IN PROGRESS'
              : 'READY';
    zones.append(
      ui.button(
        `Z-0${i + 1} // ${z.label} (${z.floors} FLOORS) [${badge}]`,
        () => intents.command({ type: 'deploy_sector1_zone', zoneId: z.id }),
        { key: `gate:sector1:${z.id}`, testid: `gate-zone-${z.id}`, cls: 'btn-big', disabled: !z.unlocked },
      ),
    );
  });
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
  return [
    section(STR.gate.sector1Title, zones),
    section(STR.gate.transitTitle, transit),
    h('p', { class: 'best-depth', text: `${STR.gate.cleared}: ${s.telemetry.sectorsCleared}` }),
    h('p', { class: 'best-depth', text: STR.gate.atlasHint }),
  ];
}

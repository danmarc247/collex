/** Gate: campaign Sector deployment buttons, Outpost II Foundry zone deployment, and hub transit. */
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

  const wrap = h('div', { class: 'gate' });
  for (const [to, label] of STR.gate.destinations) {
    wrap.append(
      ui.button(label, () => intents.command({ type: 'travel', to }), {
        key: `gate:${to}`,
        testid: `gate-${to}`,
        cls: 'btn-big',
      }),
    );
  }
  return [
    wrap,
    h('p', { class: 'best-depth', text: `${STR.gate.cleared}: ${s.telemetry.sectorsCleared}` }),
    h('p', { class: 'best-depth', text: STR.gate.atlasHint }),
  ];
}

/** A single folded list at each scaled gate, alongside the local route and the replay board. */
import type { HubService } from '../../contracts/hudState';
import { h } from '../dom';
import type { StationCtx } from './common';

const services: readonly [HubService, string][] = [
  ['merchant', 'Supplies and trade'],
  ['stash', 'Stash and saved sets'],
  ['calibration', 'Chassis profiles'],
  ['proptable', 'Salvage and sockets'],
  ['dubbing', 'Workshop and Proving Bay'],
  ['vending', 'Random gear'],
  ['gaffer', 'Equipment stock'],
  ['supervisor', 'Dispatch stock'],
  ['bounties', 'Bounties'],
  ['telemetry', 'Run reports'],
];

export function sharedServices({ ui, intents }: StationCtx): HTMLElement {
  const list = h('div', { class: 'gate' });
  for (const [id, title] of services) {
    list.append(
      ui.button(title, () => intents.openHubService?.(id), {
        key: `services:${id}`,
        testid: `services-${id}`,
        cls: 'btn-small',
      }),
    );
  }
  return h(
    'details',
    { class: 'vendor-service', 'data-testid': 'shared-services' },
    h('summary', { text: 'Outpost services' }),
    list,
  );
}

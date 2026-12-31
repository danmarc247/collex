/** What the terminals of an Outpost say. The panels of the stations show the same facts in full. */
import { getZoneModule } from '../../../../sim/content/registry';
import { observeWorld } from '../../../../sim/observations';
import { CAMPAIGN_ZONES, type HubBountiesState } from '../../../../sim/systems';
import type { Sim } from '../../../../sim/world/sim';
import { buildCampaignProgress } from '../../../contracts/campaignProgress';
import { stimSeconds, stimStatus } from '../../../contracts/stim';
import { HUB_STATION_ASSETS, type HubOperatorGlbId, operatorAt } from '../stations/stationModels';
import { resolveTileset } from '../tilesets';

export interface TerminalFact {
  readonly label: string;
  /** One to three lines of at most twelve letters. */
  readonly lines: readonly string[];
  /** The same in four letters, for the small monitors. */
  readonly short: string;
}

/** A sign has no room for a first name. */
const SURNAMES: Readonly<Record<HubOperatorGlbId, string>> = {
  op_quartermaster: 'HARGREAVE',
  op_optics_tech: 'SOLIS',
  op_telemetry_archivist: 'KROLL',
  op_lamp_rigger: 'OKONKWO-BELL',
  op_records_clerk: 'MARROW',
};

/** The last Zone that is open is the one the campaign goes on with. */
function nextZone(sim: Sim): TerminalFact {
  const { openZones } = buildCampaignProgress(sim);
  const lastOpen = CAMPAIGN_ZONES.findLastIndex((zone) => openZones.includes(zone.id));
  const sectorFirst = sim.level.theme === 'hub' ? Math.min(4, Math.max(0, sim.level.depth ?? 0)) * 3 : 0;
  const at = lastOpen < 0 ? -1 : Math.min(CAMPAIGN_ZONES.length - 1, Math.max(lastOpen, sectorFirst));
  const zone = CAMPAIGN_ZONES[at];
  if (!zone) return { label: 'NEXT ZONE', lines: ['NONE OPEN'], short: '--' };
  const name = getZoneModule(zone.id)?.displayName ?? zone.id.replaceAll('_', ' ');
  return {
    label: 'NEXT ZONE',
    lines: name.toUpperCase().split(' '),
    short: `Z-${String(at + 1).padStart(2, '0')}`,
  };
}

function bounties(sim: Sim): TerminalFact {
  const list = (sim as Sim & { hubBounties?: HubBountiesState }).hubBounties?.bounties ?? [];
  const open = list.filter((b) => b.status === 'active').length;
  const done = list.filter((b) => b.status === 'completed').length;
  return {
    label: 'BOUNTIES',
    lines: done ? [`${open} OPEN`, `${done} TO COLLECT`] : [`${open} OPEN`],
    short: `${done}/${list.length}`,
  };
}

function stock(sim: Sim): TerminalFact {
  const { stock, inventory } = observeWorld(sim);
  const count = stock?.merchant.length ?? 0;
  return {
    label: 'STOCK',
    lines: [
      `${count} ITEM${count === 1 ? '' : 'S'}`,
      `STIM ${stimStatus(stimSeconds(inventory?.stimCooldown))}`,
    ],
    short: String(count),
  };
}

function onDuty(sim: Sim): TerminalFact {
  const outpost = resolveTileset(sim.level).id;
  const people = sim.level.stations.flatMap((s) => {
    const spec = HUB_STATION_ASSETS[s.kind];
    const who = spec && operatorAt(spec, outpost);
    return who ? [who] : [];
  });
  // In the order of the stations' list, not of the floor plan.
  const names = (Object.keys(SURNAMES) as HubOperatorGlbId[])
    .filter((id) => people.includes(id))
    .map((id) => SURNAMES[id]);
  return { label: 'ON DUTY', lines: names, short: String(names.length) };
}

export const terminalFacts = (sim: Sim): readonly TerminalFact[] => [
  nextZone(sim),
  bounties(sim),
  stock(sim),
  onDuty(sim),
];

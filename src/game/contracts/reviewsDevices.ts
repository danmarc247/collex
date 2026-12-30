import { outpost } from './reviewsCombat';

const device = { ...outpost, issue: 'asset-renewal', level: 5 } as const;
const zone = { ...device, level: 14 } as const;
const gallery = { ...device, depth: 2 } as const;
const see =
  'Judge the outline and the breaks from the normal distance, then zoom in on plates, hoses and worn edges.';

/** The machines that stand on the floor of outposts and Zones. Part of `reviews`. */
export const deviceReviews = [
  {
    ...zone,
    id: 'service-device-post',
    look: 'sodium_lightbox',
    check: `A shelter post stands beside you: bent heat fins around a scorched core, one side torn open. ${see} The ring on the floor must still show how far it protects.`,
  },
  {
    ...gallery,
    id: 'service-device-portal',
    check: `The way into a Zone stands beside you: two unequal pillars and a heavy head that has slipped. ${see} The light in the opening must stay the first thing you see.`,
  },
  {
    ...gallery,
    id: 'service-device-arch',
    check: `You stand below a tall arch: pillars with an open spine of slats, a beam that has cracked and is held by clamps. ${see}`,
  },
  {
    ...zone,
    id: 'service-device-gate',
    look: 'triptych_monolith',
    check: `The light gate of the Triptych Monolith stands beside you, in the grey of its Zone. ${see}`,
  },
  {
    ...gallery,
    id: 'service-device-plinth',
    check: `A display plinth stands beside you: a ring of heavy plates around a sunken well, with one plate missing. ${see}`,
  },
  {
    ...zone,
    id: 'service-device-prism',
    look: 'polarized_prism',
    check: `A prism floats above its pedestal beside you. ${see} The laser must be as easy to follow as before.`,
  },
  {
    ...gallery,
    id: 'service-device-console',
    check: `The console of the gate stands beside you. ${see} Its screen must read as a screen.`,
  },
  {
    ...device,
    id: 'service-device-map',
    check: `The map projector of Outpost-04 stands beside you. ${see}`,
  },
  {
    ...device,
    id: 'service-device-map-two',
    depth: 1,
    check: `The map projector of Outpost II stands beside you. ${see}`,
  },
  {
    ...device,
    id: 'device-bench',
    zone: 'zone0_prologue',
    check: `A field map bench stands beside you, built from a wrecked control desk. It must never read as a kitchen table. ${see}`,
  },
] as const;

import { outpost } from './reviewsCombat';

const service = { ...outpost, issue: 'asset-renewal', level: 5 } as const;
const lift =
  'The exit lift stands beside you. Judge the four curved legs with their overlapping plates, the pit with its treads, the hoses at the feet and the one leg that has broken off with torn cable. The lit rings must be the first thing you see.';
const lamp =
  'A flood lamp stands beside you. Judge the bent hood with its cooling ribs, the tubes in their cage, the dead tube and the post made of three strands. Zoom in, then look from the normal distance.';

const counter =
  'The counter beside you is new: overlapping plates, one torn bay with hoses, worn edges and dirt in the hollows. Judge whether it belongs to this outpost and whether you know from its outline what it is for. Then zoom in.';
const lamps =
  'A lamp of this outpost stands beside you. Each outpost has a shape of its own: heat fins, folded blades, one clean wing, a burst head. Judge head and post from the normal distance.';

const trap = { ...service, level: 14, look: 'triptych_monolith' } as const;

const centre = { ...service, level: 14 } as const;
const gear = { ...centre, look: 'cyanotype_vault' } as const;

/** Stations, lamps and devices from the parts kit. Part of `reviews`. */
export const serviceReviews = [
  { ...service, id: 'service-exit', look: 'corroded_noir', check: lift },
  { ...service, id: 'service-exit-white', level: 20, look: 'white_void', check: lift },
  { ...service, id: 'service-lamp', look: 'corroded_noir', check: lamp },
  { ...service, id: 'service-lamp-white', level: 20, look: 'white_void', check: lamp },
  {
    ...service,
    id: 'service-gate',
    check:
      'The gate stands beside you. Judge the crooked seam of its overlapping lids, the heavy lintel with the drive, and the scraped warning strokes.',
  },
  { ...service, id: 'service-press', check: counter },
  { ...service, id: 'service-stores', check: counter },
  { ...service, id: 'service-telemetry', check: counter },
  { ...service, id: 'service-bench', check: counter },
  { ...service, id: 'service-bench-white', depth: 3, check: counter },
  {
    ...service,
    id: 'service-rack',
    check:
      'The weapon rack stands beside you. All five weapons must stay free and easy to tell apart in front of the padded back wall.',
  },
  {
    ...service,
    id: 'service-sign',
    look: 'corroded_noir',
    check:
      'A sign stands beside you, slipped on its legs, half of its strokes dead. Judge its outline and light.',
  },
  {
    ...service,
    id: 'service-monitor',
    look: 'corroded_noir',
    check: 'A dead channel on a bent neck stands beside you. Judge the ribs, the hood and the torn picture.',
  },
  {
    ...trap,
    id: 'service-trap-vent',
    check:
      'You stand beside a pressure vent. Judge the block with its burst lids and hoses, and whether you see at once which way it blows. The warning before each blast must read as before.',
  },
  {
    ...trap,
    id: 'service-trap-wire',
    check:
      'An arc wire runs between two posts beside you. Judge the posts and the cable channel, and whether you see the line before you run into it.',
  },
  {
    ...trap,
    id: 'service-trap-canister',
    check:
      'A slag canister stands beside you. Its glowing band must be the first thing you see. Shoot it and judge the fuse mark.',
  },
  {
    ...trap,
    id: 'service-trap-pipe',
    check:
      'A coolant standpipe stands beside you. Judge the wound pipe and the valve, then break it: the burst stump must read as broken.',
  },
  { ...service, id: 'service-lamp-two', depth: 1, check: lamps },
  { ...service, id: 'service-lamp-three', depth: 2, check: lamps },
  { ...service, id: 'service-lamp-four', depth: 3, check: lamps },
  { ...service, id: 'service-lamp-five', depth: 4, check: lamps },
  {
    ...centre,
    id: 'service-centre-forge',
    look: 'ferrofluid_forge',
    check:
      'The centrepiece of the Ferrofluid Forge stands beside you: liquid metal that burst its shell and froze in the middle of the jump. The metal must catch the light first, then the torn shell and the copper lines.',
  },
  {
    ...centre,
    id: 'service-centre-prism',
    look: 'polarized_prism',
    check:
      'The mast of the Polarized Prism stands beside you: dark crystal slabs, split and shifted, in a machine frame. A torn strip of teal signal runs down through the split. Judge whether you find the mast at once from the play camera, then the breaks and the lit edges.',
  },
  {
    ...centre,
    id: 'service-centre-vault',
    look: 'cyanotype_vault',
    seed: 8,
    check:
      'The air gate of the Cyanotype Vault stands beside you: an opened turbine column, a vented slab and one large intake that has stopped. Judge the outline from the normal distance, then zoom in on blades and slats.',
  },
  {
    ...gear,
    id: 'service-locker',
    seed: 10,
    check: 'A row of lockers stands beside you: bent doors in two layers, vents, a hose on the side.',
  },
  {
    ...gear,
    id: 'service-cart',
    seed: 8,
    check: 'A loaded cart stands beside you: worn deck, ribbed drum or gas bottles, bent handle.',
  },
] as const;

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
] as const;

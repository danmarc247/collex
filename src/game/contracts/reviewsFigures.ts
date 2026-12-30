import { outpost } from './reviewsCombat';

/** The bodies of the minor enemies, one jump per Sector. Part of `reviews`. */
export const figureReviews = [
  {
    ...outpost,
    id: 'sector-one-crew',
    issue: 'art-direction-overhaul',
    level: 12,
    look: 'corroded_noir',
    check:
      'You cannot die. The five roles of Sector I stand around you: the Proxy Frame with a mask in slices, a rain cape in shreds and bent rebar for a hand, the runner stripped to its frame with one long blade, the enforcer with a bulkhead for a shoulder and a sheared vessel on its back, the heretic in a hood of cable hoops under broken aerials, the drone with a cracked shell on five sickles. Judge whether each looks dangerous and never funny, whether outline and one slit of light tell them apart, and whether no foot slides.',
  },
  {
    ...outpost,
    id: 'noir-soldiers',
    issue: 'Collex-otsx.12',
    level: 12,
    look: 'corroded_noir',
    check:
      'You cannot die. The three soldiers of Sector I stand around you in worn grey and black shells: the runner lean and cut away to its frame, the enforcer broad with one bulkhead of a shoulder, the heretic in a hood of its own cables with arms far too long. Each has a curved skull and one red optic that still burns. Zoom in and walk round them: chipped rims, soot, a few rusted plates. Watch them walk, strike and stagger. Then zoom out: you must know each by its outline alone.',
  },
  {
    ...outpost,
    id: 'sector-two-crew',
    issue: 'art-direction-overhaul',
    level: 12,
    look: 'sodium_lightbox',
    check:
      'You cannot die. The five roles of Sector II stand around you: the trooper cut in two and welded together again out of line, with a long hooked cutter for an arm, the hound whose split face stands open around frozen spikes, the brute half drowned in slag with one arm of frozen metal, the smelter with a face and nothing behind it in the open mould it was cast in, the arc drone, a crooked fork torn out of a switchyard and drowned in black glass. Judge whether each looks dangerous and never funny, whether outline and one slit of light tell them apart, and whether no foot slides.',
  },
  {
    ...outpost,
    id: 'sector-three-crew',
    issue: 'art-direction-overhaul',
    level: 14,
    look: 'bloom_gallery',
    check:
      'You cannot die. The five roles of Sector III stand around you: the usher, a figure of upright black panes that is solid from the front and only slices from the side, with a hole where the face should be and one long glass blade for a forearm, the stalker with a beak, quills and one mantis blade, the warden with broken slabs on its back and a saw-edged wall on its arm, the sentinel with long shards standing out of its back, the prism, a pillar of black glass that snapped and never fell. Judge whether each looks dangerous and never funny, whether outline and one slit of light tell them apart, and whether no foot slides.',
  },
  {
    ...outpost,
    id: 'sector-four-crew',
    issue: 'art-direction-overhaul',
    level: 20,
    look: 'white_void',
    check:
      'You cannot die. The five roles of Sector IV stand around you on the white floor: the ivory trooper with a skull, two cyan optics and a pair of prongs for a hand, the runner with a swept crest, open mandibles and legs that bend back, the enforcer with two flat slabs for a head, ice in one shoulder and a crushing claw, the heretic with a needle mask, scalpel fingers and a coat cut into strips, the drone with two hanging blades around a hooked spindle. Judge whether each looks dangerous and never funny, whether it keeps its inner shapes instead of turning into a black cut-out, and whether outline and one slit of light tell them apart.',
  },
  {
    ...outpost,
    id: 'ivory-trooper',
    issue: 'Collex-xohe.17',
    level: 20,
    look: 'white_void',
    check:
      'You cannot die. Two ivory troopers of Sector IV come at you on the white floor. Zoom in and walk round them: worn ivory shells over black works, a skull with a layered jaw, two clipped cyan optics, cables from head to shoulder. Watch them walk, strike and stagger. Feet should not slide, and no shell should cut into the next. Then zoom out: they must still stand out from the floor.',
  },
  {
    ...outpost,
    id: 'sector-five-crew',
    issue: 'art-direction-overhaul',
    level: 25,
    look: 'astrolabe_abyss',
    check:
      'You cannot die. The five roles of Sector V stand around you: the trooper cut into level slices that were dragged out behind its right shoulder, with a hollow head, the hound split along its back like a hull with one crack of light inside, the enforcer with a fallen vault rib through its shoulders, the arbiter with a steep girder rammed through its chest, the weaver, a torn cage of pale ribs around a cracked kernel. Judge whether each looks dangerous and never funny, whether the two arbiters can be told apart at once, and whether they look as well made as a boss.',
  },
  {
    ...outpost,
    id: 'finale-crew',
    issue: 'art-direction-overhaul',
    level: 30,
    weapon: 'rifle',
    look: 'wet_room_finale',
    check:
      'You cannot die. The three operatives of the last arena stand around you, white over black with one red cut from the brow down: the trooper with a lancet arm, the enforcer with white slabs on its back and one on its arm, the heretic with open ribs and needle hands. Judge whether they are more frightening than every Sector before, whether they belong to the Pale Sovereign, and whether each outline is clear.',
  },
  {
    ...outpost,
    id: 'people-outpost-one',
    issue: 'art-direction-overhaul',
    check:
      'You stand before the supply post of Outpost-04. Pell Hargreave compares two tablets: flat sealed helmet with two filters, three thick pressure vessels on the back. Go on to Maren Solis at the bench (a blank split face, a lens on an arm over the head) and Vesper Kroll at the records desk (no eyes, large ear housings, a crossbar with one dead half). Judge whether they look like people who live in worn suits, calm and a little wrong, and whether the job shows without a joke.',
  },
  {
    ...outpost,
    id: 'people-crew',
    issue: 'Collex-xohe.6',
    check:
      'You stand among the crew that walks about in Outpost-04. All wear the same worn deck suit, and each has one shape nobody else has: the sweeper a drum across the back, the courier a slab like a door, the runner three broken plates behind the head; near their stations Pell with three thick vessels, Solis with the great lens, Kroll with the crossbar. Stand still: the sweeper sweeps, the courier heaves the load, the runner reads the left wrist. Go nearer than 4 m and their heads turn to you. Watch the hose and the loose ends swing late when they set off, stop and turn. Judge whether you know each from above by outline alone, whether nobody looks funny, and whether they read as people and not as enemies. Walk away about 13 m and watch whether you notice the change to the simpler body.',
  },
  {
    ...outpost,
    id: 'people-outpost-two',
    issue: 'art-direction-overhaul',
    depth: 1,
    check:
      'You stand before the bench of Outpost II. Marguerite Okonkwo-Bell has it here: a coil of cable as thick as an arm around the body, a dead floodlight on a mast, braces on both legs, a lamp head open in her hand. Philippa Marrow has the records desk. Judge whether both read against the hot floor, whether they belong to the same family as Pell, and whether each has an outline of her own.',
  },
  {
    ...outpost,
    id: 'people-outpost-three',
    issue: 'art-direction-overhaul',
    depth: 2,
    check:
      'You stand before the bench of Outpost III, where Maren Solis works again. Judge whether the pale suit and the lens over the head read against the dark violet hall, and whether Pell at the shop and Philippa at the records desk belong to the same place.',
  },
  {
    ...outpost,
    id: 'people-outpost-four',
    issue: 'art-direction-overhaul',
    depth: 3,
    check:
      'You stand before the records desk of the white Outpost IV. Philippa Marrow stamps a ledger: a pane of black glass instead of a face, a stiff long skirt, thin plates that stand out of the back like files in an uneven fan. Judge whether she keeps her inner shapes on the pale floor instead of turning into a black cut-out. Marguerite is at the bench.',
  },
  {
    ...outpost,
    id: 'people-outpost-five',
    issue: 'art-direction-overhaul',
    depth: 4,
    check:
      'You stand before the supply post of Outpost V. Pell, Solis and Philippa are here in grey with red lamps. Judge whether they stand out from the dark floor and still look like the same three people as before.',
  },
] as const;

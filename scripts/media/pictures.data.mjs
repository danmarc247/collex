/**
 * What the light wall of each place shows, and how it was asked for. One picture per place. Every still is ordered
 * in black and white with a single part in pure red: `grade.mjs` turns white into the first hue of the Zone, red
 * into the second. `film`: what moves on it. wet_room_finale has no light wall.
 */
const INK =
  'Black and white pen and ink engraving: crisp contour lines, dense parallel hatching in the shade, deep solid black ground, hard white light from one side. Everything is black, white and grey except one single part, which is pure saturated red.';
const PLAIN =
  'Filling the whole wide frame from edge to edge, no border, no frame, no letters, no numbers, no signs, no people.';
const ask = (subject) => `${subject} ${INK} ${PLAIN}`;

export const PICTURES = {
  projection_sanctuary: {
    seed: 4101,
    prompt: ask(
      'A wall of heavy optical barrels of different sizes, packed tightly like organ pipes seen from the front, each lens deep and dark with one curved highlight, grown together by ribbed hoses and tendons of cable. One lens in the middle right glows red.',
    ),
  },
  corroded_noir: {
    seed: 4102,
    prompt: ask(
      'A colossal spinal column of riveted steel vertebrae runs horizontally across the whole width, side view, very close. Corroded plates, hanging tendons of cable, water running down in thin straight lines. One vertebral disc is red.',
    ),
  },
  subdeck_media: {
    seed: 4103,
    prompt: ask(
      'Cross-section through a dark undersea machine deck: a honeycomb of pressure cells with thin stretched membranes, every cell holding a coiled ribbed duct, thick pipes diving down between them. One small cell is red.',
    ),
  },
  cyanotype_vault: {
    seed: 4104,
    prompt: ask(
      'X-ray view of a huge round vault door seen exactly from the front: transparent layers of bolts, cams, gear teeth and radial locking bars over each other, exact thin construction lines continuing past the edge. One curved cam is red.',
    ),
  },
  hub_foundry: {
    seed: 4105,
    prompt: ask(
      'Cutaway of a blast furnace built like a rib cage: curved iron ribs left and right, a tall white hot stream of metal falling in the middle into a black ladle, chains and bellows between the ribs. One valve wheel is red.',
    ),
  },
  sodium_lightbox: {
    seed: 4106,
    prompt: ask(
      'Tall industrial windows in a row, brightly lit from behind, and in front of them the black silhouettes of enormous turbine blades and crane hooks, cut hard by the window bars. One window pane is red.',
    ),
  },
  ferrofluid_forge: {
    seed: 4107,
    prompt: ask(
      'Magnetic black fluid pulled into rows of sharp glossy spikes between two huge iron pole shoes, one from above and one from below, the spikes bending towards each other along the field, fine ridges on every spike. One thin copper winding is red.',
    ),
  },
  amber_dew: {
    seed: 4108,
    prompt: ask(
      'Heavy drops of clear resin hang from a ribbed ceiling, stretched long, and inside each drop a precise clockwork part is trapped: a gear, a jointed leg, a coil. Strong rim light on the drops. One gear is red.',
    ),
  },
  hub_gallery: {
    seed: 4109,
    prompt: ask(
      'A gigantic half open iris shutter seen from the front, its overlapping curved blades ribbed like muscle and edged with steel, behind the opening a deep tunnel of further blades. One blade is red.',
    ),
  },
  bloom_gallery: {
    seed: 4110,
    prompt: ask(
      'Botanical cross-section of a machine flower: long petals of thin ribbed sheet metal fold open around a turbine core, veins turn into cables, sharp petal tips reach the edges of the frame. The core is red.',
    ),
  },
  triptych_monolith: {
    seed: 4111,
    prompt: ask(
      'Three upright black monoliths of equal width side by side, each split open by a tall narrow gap of white light, inside the gaps ribbed tunnels run into the depth. Smooth stone, fine cracks. In the middle one a thin vertical strip is red.',
    ),
  },
  polarized_prism: {
    seed: 4112,
    prompt: ask(
      'A large fractured crystal clamped by two steel jaws, sharp facets, curved stress lines like contour maps inside every facet, splinters flying off flat to the picture. One facet is red.',
    ),
  },
  hub_bleach: {
    seed: 4113,
    prompt: ask(
      'Enormous sheets of paper run through a tower of polished rollers and fold over each other like cloth, seen from the side, clean white planes against black, thin shadow lines. One roller is red.',
    ),
  },
  white_void: {
    seed: 4114,
    prompt: ask(
      'A pale eroded shell shaped like a hip joint and a turbine housing at once, hanging from hundreds of thin straight wires in a black void, its surface drawn with fine stippled dots, pieces missing. One wire bundle is red.',
    ),
  },
  schematic_vellum: {
    seed: 4115,
    prompt: ask(
      'Exploded technical drawing of a rotary engine with jointed ribs, all parts lined up along one horizontal axis, thin white construction lines, arcs and centre lines on black, exact and airy with much empty space. One rotor is red.',
    ),
  },
  frost_monolith: {
    seed: 4116,
    prompt: ask(
      'A frozen turbine rotor seen from the front, blades covered by feathered ice crystals that grow along the metal, icicles, cracks in clear ice, half of it sunk in a glacier wall. One thin branching vein is red.',
    ),
  },
  hub_collapse: {
    seed: 4117,
    prompt: ask(
      'A collapsed lattice mast lies buckled across the whole width, bent girders like broken ribs, steel cables still taut, dust and splinters hanging in a hard beam of light. One cable is red.',
    ),
  },
  splintered_web: {
    seed: 4118,
    prompt: ask(
      'Hundreds of taut steel cables run from all edges of the frame into one ribbed knot of clamps left of the middle, thin splintered glass plates hang between them. One clamp is red.',
    ),
  },
  astrolabe_abyss: {
    seed: 4119,
    prompt: ask(
      'View straight down a bottomless shaft through nested toothed rings and tilted armillary hoops, each ring engraved with fine tick marks, smaller and smaller towards a black centre. One ring is red.',
    ),
  },
  synaptic_cortex: {
    seed: 4120,
    prompt: ask(
      'Close view of deep winding folds like a brain, but every fold is a bundle of thousands of parallel cables and fine tubes, tied by metal clips, dark gaps between the folds. A few tiny connectors are red.',
    ),
  },
};

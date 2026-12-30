import { outpost } from './reviewsCombat';

/** Surface pattern library trial across three Zones (wall panels, landmark plates, machine housings). */
export const patternReviews = [
  {
    ...outpost,
    id: 'pattern-wall',
    issue: 'generated-media.2.1',
    level: 3,
    look: 'corroded_noir',
    check:
      'In Corroded Noir, walk along the hex wall panels and zoom in: milled ribs and bulkhead grooves catch the sodium light without shifting the palette or hiding warnings.',
  },
  {
    ...outpost,
    id: 'pattern-landmark',
    issue: 'generated-media.2.1',
    level: 14,
    look: 'triptych_monolith',
    check:
      'In Triptych Monolith, approach the central landmark plates: standing-wave Chladni ridges read in the raking light while keeping the monochrome palette intact.',
  },
  {
    ...outpost,
    id: 'pattern-housing',
    issue: 'generated-media.2.1',
    level: 12,
    look: 'ferrofluid_forge',
    check:
      'In Ferrofluid Forge, inspect the machine housings and field cabinets: braided cable relief reads on the metal panels without adding a new hue or clutter.',
  },
] as const;

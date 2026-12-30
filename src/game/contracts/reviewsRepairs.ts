import { outpost } from './reviewsCombat';

const site = { ...outpost, issue: 'Collex-37iz.3', level: 27, weapon: 'rifle' } as const;

/** The broken detail of each outpost, with one repair in hand. Part of `reviews`. */
export const repairReviews = [
  {
    ...site,
    id: 'repair-outpost-04',
    depth: 0,
    check:
      'The relay post beside you is broken: its aerial leans, the lamp is out. Press F: the aerial stands, the lamp is lit and Kroll says a line. Judge whether broken and repaired are clear at a glance.',
  },
  {
    ...site,
    id: 'repair-outpost-ii',
    depth: 1,
    check:
      'The coolant pipe beside you is split. Press F: a riser with a lit gauge replaces the joint and Marguerite says a line. Judge whether broken and repaired are clear at a glance.',
  },
  {
    ...site,
    id: 'repair-outpost-iii',
    depth: 2,
    check:
      'The reading lamp has come down in front of the telescreen. Press F: it hangs over the screen again, lit, and Dr. Solis says a line. Judge whether broken and repaired are clear at a glance.',
  },
  {
    ...site,
    id: 'repair-outpost-iv',
    depth: 3,
    check:
      'The service panel on the column hangs crooked. Press F: it sits straight and is lit, and Odalys says a line. Judge whether broken and repaired are clear at a glance.',
  },
  {
    ...site,
    id: 'repair-outpost-v',
    depth: 4,
    check:
      'One cable post beside the spool is down. Press F: both posts stand, the cable runs between them under a lit lamp, and Teddy says a line. Judge whether broken and repaired are clear at a glance.',
  },
] as const;

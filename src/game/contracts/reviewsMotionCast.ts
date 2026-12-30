import { outpost } from './reviewsCombat';

/** One body alone with the player, to judge how it moves (change hero-motion). Part of `reviews`. */
const jump = { ...outpost, issue: 'hero-motion' } as const;
const BOSS =
  'One boss, alone with you in the open. You cannot die. Stand still, walk round it, run away and back. ';
const ONE = 'One enemy, alone with you in the open. You cannot die; it falls to a few blows. ';

export const motionCastReviews = [
  {
    ...jump,
    id: 'motion-boss-leviathan',
    level: 14,
    look: 'amber_dew',
    check: `${BOSS}The Cobalt Leviathan: one slow wave runs from its pelvis to its head, also while it walks. It steps when it turns, and the blow stops dead.`,
  },
  {
    ...jump,
    id: 'motion-boss-dreadnought',
    level: 18,
    look: 'triptych_monolith',
    check: `${BOSS}The Chrome Dreadnought turns like a turret, from notch to notch, and stands dead still in each. Each step sinks into the floor.`,
  },
  {
    ...jump,
    id: 'motion-boss-colossus',
    level: 23,
    look: 'frost_monolith',
    check: `${BOSS}The Ink Colossus carries a black polished sphere, cut into slices that slipped sideways, around a body with nobody inside. It leans like a block until it falls, and catches itself. When it walks the whole block goes over the leg that carries.`,
  },
  {
    ...jump,
    id: 'motion-boss-wraith',
    level: 25,
    look: 'astrolabe_abyss',
    check: `${BOSS}The Masked Wraith: the head stays where it is while the body slips aside under it, then it shivers.`,
  },
  {
    ...jump,
    id: 'motion-boss-sovereign',
    level: 30,
    look: 'wet_room_finale',
    check: `${BOSS}The Pale Sovereign is too still. It only grows taller and tips its head, until it snaps back.`,
  },
  {
    ...jump,
    id: 'motion-body-hand',
    level: 11,
    look: 'ferrofluid_forge',
    check: `${ONE}The Sector II trooper was cut in two and welded: the hips turn first, the upper half grinds after them. It hauls the long jaw on its right arm.`,
  },
  {
    ...jump,
    id: 'motion-body-usher',
    level: 17,
    look: 'triptych_monolith',
    check: `${ONE}The glass doorkeeper of Sector III: it stands upright and still, glides, and its panes arrive late, one after the other.`,
  },
  {
    ...jump,
    id: 'motion-body-fork',
    level: 11,
    look: 'ferrofluid_forge',
    check: `${ONE}The bent fork of Sector II hangs from its long rail like a weight on a hook. It winds up by swinging back, and hits with the glass at its foot.`,
  },
  {
    ...jump,
    id: 'motion-body-prism',
    level: 17,
    look: 'triptych_monolith',
    check: `${ONE}The broken pillar of Sector III turns about its own axis from face to face. Its loose slices drift out as it winds up and close with the blow.`,
  },
  {
    ...jump,
    id: 'motion-body-weaver',
    level: 25,
    look: 'splintered_web',
    check: `${ONE}The rib cage of Sector V breathes with its blades. They open one after the other and close at once.`,
  },
  {
    ...jump,
    id: 'motion-body-arbiter',
    level: 25,
    look: 'astrolabe_abyss',
    check: `${ONE}The caster of Sector V hangs on a girder that is too heavy for it: the girder goes down first, the body swings after it.`,
  },
] as const;

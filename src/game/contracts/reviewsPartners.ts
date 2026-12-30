import { outpost } from './reviewsCombat';

const replay = {
  ...outpost,
  issue: 'Off-shift partners',
  look: 'splintered_web',
  level: 27,
  weapon: 'rifle',
} as const;

/** One jump for each operator and their call. Part of `reviews`. */
export const partnerReviews = [
  {
    ...replay,
    id: 'partner-kroll',
    check:
      'A group comes from behind. Vesper Kroll says so once, a blue chip under the clearance gauge gives number and side, and chevrons at your feet point to four corners round the group. Turn round or kill them: everything goes. Then mute the sound and turn subtitles off: judge whether chip and marks are enough.',
  },
  {
    ...replay,
    id: 'partner-solis',
    check:
      'A boss attacks and cannot hurt you. Dr. Maren Solis names the attack on the chip while it winds up, and a blue ring with four ticks marks the caster. She speaks only now and then. Judge whether the name helps, whether it stays out of the way of the red marks, and whether it is gone when the attack lands.',
  },
  {
    ...replay,
    id: 'partner-pell',
    check:
      'Eight enemies are left, far away. Pell Hargreave shows the way with a chip and chevrons at your feet. Follow them round the corners. When five are left the radar takes over and the call ends. With Reduced motion on, the chevrons stand still.',
  },
] as const;

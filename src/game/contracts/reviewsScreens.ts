import { outpost } from './reviewsCombat';

/** Screens that show the page itself, and recordings. Part of `reviews`. */
export const screenReviews = [
  {
    ...outpost,
    id: 'live-terminals',
    issue: 'Collex-nyvl.9',
    check:
      'You stand among the signs and small monitors of Outpost-04. In a browser that can draw page content into a texture they show the next Zone, the open bounties, the stock and who is on duty; everywhere else they show the bars and lamps they always had. Judge whether you can read a sign from here, and whether the text belongs to the sign. Buy something from the quartermaster and come back: the number has changed. With Reduced motion or Reduce flashing on, the torn band stands still.',
  },
  {
    ...outpost,
    id: 'recorded-apparition',
    issue: 'Collex-nyvl.10',
    depth: 2,
    check:
      'You stand at the Acoustic Relay Booth of Outpost III while Teddy’s unwiped off-duty recording of K-03 plays. On the high and ultra tiers K-03 gathers from the floor up as a cloud of splats in the hue of the Outpost, holds and laughs while scan-bands slip and missing patches open in the body, then blows apart into dust and releases its memory. With Reduced motion on, the figure fades in calmly without scattering or tearing and fades out again.',
  },
] as const;

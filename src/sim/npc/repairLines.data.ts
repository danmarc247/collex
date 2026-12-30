/** What the crew says when a broken detail of its outpost is restored. Said once, by outpost. */
export interface RepairLine {
  /** Speaker tag, shown by its full name (`formatSpeakerDisplayName`). */
  readonly speaker: string;
  readonly line: string;
}

/** They name no weather and no ending, so they fit before and after the finale. */
export const REPAIR_LINES = {
  projection_sanctuary: {
    speaker: 'kroll',
    line: "That post has hissed at me since my first shift. Listen. No, that's it. That's how it sounds now.",
  },
  hub_foundry: {
    speaker: 'gaffer',
    line: "I've had a bucket under that joint for months. Help me shift it. Mind, it's full.",
  },
  hub_gallery: {
    speaker: 'solis',
    line: "The lamp's level. I checked it twice. Now show me your hands, that glass was sharp.",
  },
  hub_bleach: {
    speaker: 'proptable',
    line: "Eight screws. I'd kept seven of them in a jar, so one's new. You won't find it. I can.",
  },
  hub_collapse: {
    speaker: 'dubbing',
    line: "The line's stopped ticking. Stand by the spool and say something. Anything. I only want to hear it arrive.",
  },
} as const satisfies Readonly<Record<string, RepairLine>>;

export const REPAIR_EARNED: RepairLine = {
  speaker: 'K-04',
  line: 'One repair earned. Pick something broken at an outpost.',
};

/**
 * The one motion language of the menus, in milliseconds and pixels. DESIGN.md ("Motion") and
 * `menuMotion.css` carry the same values; `menuMotionTokens.test.ts` keeps the three together.
 */
export const MENU_MOTION = {
  /** A panel comes in from its edge, and leaves faster than it came. */
  open: 200,
  close: 120,
  /** Something answers in place: tab content, a new row, an exchanged card. */
  answer: 160,
  /** The selection mark goes to the new item. */
  travel: 220,
  /** A number counts to its new value and its box is tinted once. */
  count: 240,
  /** The hairline under a heading draws in once. */
  line: 280,
  /** Blocks of an opening panel follow each other by this much, for this many steps at most. */
  step: 10,
  steps: 8,
  panelShift: 24,
  nudge: 8,
  ease: 'cubic-bezier(0.16, 1, 0.3, 1)',
} as const;

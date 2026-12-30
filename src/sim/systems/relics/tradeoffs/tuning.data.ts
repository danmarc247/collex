/** Numbers of the four relics that trade one thing for another. Steps are 1/60 s, lengths metres. */
export const TRADEOFF_RULES = {
  /** Returning Shot Visor. `share`: damage of each pass. `arrive`: how near the player a shot ends. */
  channel: { share: 0.7, arrive: 0.6, spareSteps: 20 },
  /** Contagious Decoy Coat: who comes this close to the decoy catches what it carries. */
  skin: { reach: 1.6 },
  /** Undertow Hammer: every `strikes`th paid strike pulls. */
  space: { energy: 6, strikes: 3, radius: 5, pull: 2, gap: 0.1 },
  /** Second Blast Badge. */
  memory: { delaySteps: 42, share: 0.5 },
} as const;

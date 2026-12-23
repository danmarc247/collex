/** Single story or ambient bark line emitted by a narrator. */
export interface StoryDialogLine {
  readonly speaker: string;
  readonly line: string;
  readonly card?: string;
}

/** Player-selectable choice in an active story conversation. */
export interface StoryDialogChoice {
  readonly index: number;
  readonly text: string;
}

/** Read-only snapshot of an active interactive story conversation. */
export interface StoryDialogSnapshot {
  readonly lines: readonly StoryDialogLine[];
  readonly choices: readonly StoryDialogChoice[];
  /** The game waits for this answer. */
  readonly mustAnswer?: boolean;
}

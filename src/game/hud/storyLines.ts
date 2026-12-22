/** How the lines of a talk are set: names where the speaker changes, and narration apart from speech. */
import { h } from './dom';
import './storyLines.css';

export interface StoryLinePart {
  readonly text: string;
  readonly narration: boolean;
}

/** "…, he says softly." The story writes such remarks into the spoken line, after a comma or a dash. */
const REMARK =
  /(?<=[,—]\s?)(?:he|she|they|[A-Z][a-z]+) (?:says|murmurs|whispers|adds|remarks|calls|stops)\b[^.:]*(?:\. Then, lower:|[.:])/g;

export function splitNarration(line: string): StoryLinePart[] {
  const parts: StoryLinePart[] = [];
  let end = 0;
  for (const m of line.matchAll(REMARK)) {
    if (m.index > end) parts.push({ text: line.slice(end, m.index), narration: false });
    parts.push({ text: m[0], narration: true });
    end = m.index + m[0].length;
  }
  if (end < line.length) parts.push({ text: line.slice(end), narration: false });
  return parts;
}

/**
 * The name in front of each line of a page, or null. `names` holds null for narration. A page with
 * one speaker needs none, because the title names them.
 */
export function pageTags(names: readonly (string | null)[]): (string | null)[] {
  if (new Set(names.filter((n) => n !== null)).size < 2) return names.map(() => null);
  let last: string | null = null;
  return names.map((name) => {
    if (name === null || name === last) return null;
    last = name;
    return name;
  });
}

export function storyLineElement(line: string, name: string | null, tag: string | null): HTMLElement {
  if (name === null) return h('p', { class: 'story-line story-line--narrator' }, line);
  return h(
    'p',
    { class: 'story-line', 'data-voice': name },
    ...(tag === null ? [] : [h('span', { class: 'story-tag', text: `${tag}: ` })]),
    ...splitNarration(line).map((p) =>
      p.narration ? h('span', { class: 'story-remark', text: p.text }) : p.text,
    ),
  );
}

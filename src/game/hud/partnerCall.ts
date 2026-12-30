/**
 * The operator on the line during a replay. The short call is always readable. The spoken line follows the
 * subtitle setting and gives way to the story: it neither starts nor stays while anybody else speaks.
 */
import { partners as text } from '../contracts/strings/partners';
import { h, setHidden, setText } from './dom';
import type { Part } from './part';
import type { HudIntents, HudState } from './state';
import './partnerCall.css';

export const PARTNER_VOICE = {
  /** Quiet time between two lines, and between two sounds. */
  gapMs: 8000,
  /** A line is taken down this long after it came up. */
  lifeMs: 4000,
  /** Once its call is over it goes, but not before this time to read it. */
  minReadMs: 1500,
  /** How long a story line counts as being spoken when no subtitle shows it. */
  storyMs: 6000,
} as const;

export function createPartnerCall(
  intents: Pick<HudIntents, 'uiSound'>,
  /** True while a story line is on the screen. */
  storyShown: (el: HTMLElement) => boolean = (el) =>
    el.closest('.hud')?.querySelector('.barks:not([hidden]) .bark') != null,
  now: () => number = () => performance.now(),
): Part {
  const arrow = h('span', { class: 'partner-arrow', 'aria-hidden': 'true' });
  const words = h('span', { class: 'partner-words', 'data-testid': 'partner-words' });
  const chip = h('p', { class: 'partner-chip', hidden: true, 'data-testid': 'partner-chip' }, arrow, words);
  const speaker = h('span', { class: 'partner-speaker' });
  const said = h('span', {});
  const line = h(
    'p',
    { class: 'partner-line', hidden: true, role: 'status', 'data-testid': 'partner-line' },
    speaker,
    said,
  );
  const el = h('div', { class: 'partner-call', 'data-testid': 'partner-call' }, chip, line);

  let shown: HudState['partner'];
  let heardId = -1;
  let spokeAt = Number.NEGATIVE_INFINITY;
  let speaking = false;
  let storyUntil = Number.NEGATIVE_INFINITY;
  let lastBark = -1;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function hush(): void {
    clearTimeout(timer);
    timer = undefined;
    speaking = false;
    setHidden(line, true);
  }

  /** Notes new story lines, which may have no subtitle on the screen. */
  function listen(s: HudState): void {
    for (const { id } of s.barks)
      if (id > lastBark) {
        lastBark = id;
        storyUntil = now() + PARTNER_VOICE.storyMs;
      }
  }

  const othersSpeak = (s: HudState): boolean =>
    s.conversation != null || now() < storyUntil || storyShown(el);

  function speak(s: HudState, call: NonNullable<NonNullable<HudState['partner']>['call']>): void {
    spokeAt = now();
    intents.uiSound('partner');
    const lines = text.lines(call.kind, call.cast);
    if (!s.settings.subtitles || lines.length === 0) return;
    setText(speaker, text.names[call.operator]);
    setText(said, lines[call.id % lines.length] ?? '');
    setHidden(line, false);
    speaking = true;
    clearTimeout(timer);
    timer = setTimeout(hush, PARTNER_VOICE.lifeMs);
  }

  return {
    el,
    update(s) {
      const call = s.partner?.call ?? null;
      if (s.partner !== shown) {
        shown = s.partner;
        setHidden(chip, !call);
        if (call) {
          chip.dataset.kind = call.kind;
          setText(arrow, call.kind === 'cast' ? '!' : text.arrow(call.side));
          setText(words, text.call(call.kind, call.side, call.count, call.cast));
        }
      }
      listen(s);
      if (call && call.id !== heardId) {
        heardId = call.id;
        // A call that comes too soon after the last one, or during a story line, stays a chip and a mark.
        if (!othersSpeak(s) && now() - spokeAt >= PARTNER_VOICE.gapMs) speak(s, call);
      }
      if (!speaking) return;
      const read = now() - spokeAt >= PARTNER_VOICE.minReadMs;
      if (othersSpeak(s) || !s.settings.subtitles || s.scene === 'hub' || s.hp <= 0 || (!call && read))
        hush();
    },
    dispose: hush,
  };
}

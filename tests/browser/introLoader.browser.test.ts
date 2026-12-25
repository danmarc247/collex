/** The intro loader in a real DOM (openspec/specs/boot-and-loader). */
import { afterEach, expect, test, vi } from 'vitest';
import { BUILD_LABEL } from '../../src/build';
import { type IntroLoader, startIntroLoader } from '../../src/game/overlays/introLoader';

let loader: IntroLoader | undefined;
afterEach(() => {
  loader?.dispose();
  loader = undefined;
  vi.useRealTimers();
  document.body.classList.remove('intro-reveal');
});

const shown = () => document.querySelectorAll('.intro-loader');

test('Start state: the loader shows 000% and the build label in capitals', () => {
  vi.useFakeTimers();
  loader = startIntroLoader(true);
  expect(shown()[0]?.querySelector('.intro-loader-pct')?.textContent).toBe('000%');
  expect(shown()[0]?.querySelector('.intro-loader-stage')?.textContent).toBe(
    `INIT // ${BUILD_LABEL.toUpperCase()}`,
  );
});

test('Fast load: finished after 200 ms, the loader stays until 900 ms after its start', () => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
  });
  const dismissed = vi.fn();
  loader = startIntroLoader(true, dismissed);
  vi.advanceTimersByTime(200);
  loader.finish();
  vi.advanceTimersByTime(680);
  expect(dismissed).not.toHaveBeenCalled();
  expect(shown()).toHaveLength(1);
  vi.advanceTimersByTime(400);
  expect(dismissed).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(460);
  expect(shown()).toHaveLength(0);
  expect(document.body.classList.contains('intro-reveal')).toBe(true);
});

test('Background tab: with no animation frames the failsafe timer dismisses the loader', () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  const frames = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1);
  try {
    const dismissed = vi.fn();
    loader = startIntroLoader(true, dismissed);
    loader.finish();
    vi.advanceTimersByTime(899);
    expect(dismissed).not.toHaveBeenCalled();
    vi.advanceTimersByTime(261);
    expect(dismissed).toHaveBeenCalledOnce();
  } finally {
    frames.mockRestore();
  }
});

test('Hot reload: an old loader is removed before the new one is added', () => {
  const old = document.createElement('div');
  old.className = 'intro-loader';
  document.body.append(old);
  loader = startIntroLoader(true);
  expect(old.isConnected).toBe(false);
  expect(shown()).toHaveLength(1);
});

// Scenario: Collapse preview
test('a loader that is not wanted, as with ?collapse=1, adds no element', () => {
  loader = startIntroLoader(false);
  loader.setProgress(50, 'ANY');
  loader.finish();
  expect(shown()).toHaveLength(0);
  expect(document.body.classList.contains('intro-active')).toBe(false);
});

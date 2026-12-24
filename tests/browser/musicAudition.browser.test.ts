/** A file picked in the debug view plays as a loop (openspec/specs/music-player). */
import { expect, test, vi } from 'vitest';
import { createMusicControls } from '../../src/game/hud/debug/musicControls';
import { wavLoop } from './wavLoop';

// Scenario: Pick a file
// Scenario: Stop loop
test('a picked "theme.mp3" loops, the track line names it, and STOP LOOP ends it', async () => {
  const track = document.createElement('p');
  const controls = createMusicControls(track);
  const starts = vi.spyOn(AudioBufferSourceNode.prototype, 'start');
  try {
    const input = controls.musicRow.querySelector('input[type="file"]') as HTMLInputElement;
    const files = new DataTransfer();
    // The decoder reads the content, not the name.
    files.items.add(new File([wavLoop()], 'theme.mp3', { type: 'audio/mpeg' }));
    input.files = files.files;
    input.dispatchEvent(new Event('change'));
    await vi.waitFor(() => expect(track.textContent).toBe('theme.mp3 (local loop)'));
    expect(starts).toHaveBeenCalledOnce();
    const source = starts.mock.contexts[0] as AudioBufferSourceNode;
    expect(source.loop).toBe(true);
    const stops = vi.spyOn(source, 'stop');
    const stop = [...controls.musicRow.querySelectorAll('button')].find((b) => b.textContent === 'STOP LOOP');
    stop?.click();
    expect(track.textContent).toBe('stopped');
    await vi.waitFor(() => expect(stops).toHaveBeenCalledOnce());
  } finally {
    controls.dispose();
    starts.mockRestore();
  }
});

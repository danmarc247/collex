import type { MusicPlayer } from '../../../engine/audio/musicPlayer';
import { h, setText } from '../dom';
export function createMusicControls(liveTrack: HTMLElement) {
  let music: MusicPlayer | undefined;
  let trackRequest = 0;
  const fileInput = h('input', { type: 'file', accept: 'audio/mpeg,audio/mp3,audio/*', class: 'dbg-file' });
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files?.[0];
    if (!f) return;
    const request = ++trackRequest;
    try {
      const { createMusicPlayer } = await import('../../../engine/audio/musicPlayer');
      if (request !== trackRequest) return;
      music ??= createMusicPlayer();
      const label = await music.loadLocalFile(f);
      if (request === trackRequest) setText(liveTrack, label);
    } catch {
      if (request === trackRequest) setText(liveTrack, 'Could not play this file');
    }
  });
  const stopBtn = h('button', { type: 'button', class: 'btn', text: 'STOP LOOP' });
  stopBtn.addEventListener('click', () => {
    trackRequest++;
    music?.stop();
    setText(liveTrack, 'stopped');
  });
  const musicRow = h(
    'div',
    { class: 'dbg-music-row' },
    h('span', {
      class: 'muted small',
      text: 'MP3 LOOP AUDITION (one file per slot, names in public/music/README.md):',
    }),
    fileInput,
    stopBtn,
  );

  return {
    musicRow,
    dispose() {
      trackRequest++;
      music?.dispose();
    },
  };
}

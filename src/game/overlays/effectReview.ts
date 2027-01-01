import type { AudioEngine, AudioVolumes } from '../../engine/audio/api';
import { EFFECT_SCENES, renderEffectReview, SEGMENT_SECONDS } from '../../engine/audio/audition';
import { h } from '../contracts/dom';

export function showEffectReview(audio: AudioEngine, volume: AudioVolumes & { muted: boolean }) {
  const banner = document.querySelector('[data-testid="review-banner"]');
  if (!banner) return;
  const list = h('select', { 'aria-label': 'Start with effect' });
  for (const scene of EFFECT_SCENES) list.append(h('option', { text: scene.name }));
  const button = h('button', { type: 'button', text: 'Play' });
  const status = h('output', { 'aria-live': 'polite' });
  let buffer: AudioBuffer | undefined;
  let source: AudioBufferSourceNode | undefined;
  let timer = 0;
  let output: GainNode | undefined;
  const stop = () => {
    clearInterval(timer);
    output?.disconnect();
    output = undefined;
    if (source) {
      source.onended = null;
      source.stop();
      source.disconnect();
      source = undefined;
    }
    status.textContent = '';
    button.textContent = 'Play';
    list.disabled = false;
  };
  button.onclick = async () => {
    if (source) return stop();
    button.disabled = list.disabled = true;
    status.textContent = 'Preparing…';
    try {
      await audio.unlock();
      const ctx = audio.context;
      if (!ctx) throw Error('Audio unavailable');
      buffer ??= await renderEffectReview();
      if (!banner.isConnected) return;
      const gain = ctx.createGain();
      output = gain;
      gain.gain.value = volume.muted ? 0 : volume.master * volume.effects;
      gain.connect(ctx.destination);
      const start = ctx.currentTime;
      const first = list.selectedIndex;
      source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);
      source.onended = stop;
      source.start(start, first * SEGMENT_SECONDS);
      button.textContent = 'Stop';
      const update = () => {
        if (!banner.isConnected) return stop();
        const index = first + Math.floor((ctx.currentTime - start) / SEGMENT_SECONDS);
        status.textContent = EFFECT_SCENES[index]?.name ?? '';
      };
      update();
      timer = window.setInterval(update, 125);
    } catch {
      stop();
      status.textContent = 'Could not play effects.';
    } finally {
      button.disabled = false;
    }
  };
  banner.prepend(h('div', {}, list, button, status));
}

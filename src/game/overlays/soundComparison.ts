import type { AudioEngine } from '../../engine/audio/api';
import {
  AmbienceVoices,
  fillNoise,
  LAYERS,
  mulberry32,
  type NoiseColor,
  stopSafely,
} from '../../engine/audio/audition';
import { SAMPLES } from '../../engine/audio/samples/manifest';
import { h } from '../contracts/dom';

interface ReviewCandidate {
  readonly group: 'weather' | 'machine';
  readonly oldLayer: string | null;
  readonly files: readonly string[];
}

const WORLD_REVIEW = 'review/2026-12-30/media-sound-world';

/** Review-only world candidates (weather loops and distant machinery) not yet shipped in `SAMPLES`. */
export const WORLD_REVIEW_CANDIDATES: Readonly<Record<string, ReviewCandidate>> = {
  rain_metal: {
    group: 'weather',
    oldLayer: 'rain_sheet_metal',
    files: [`${WORLD_REVIEW}/textures/rain_metal.ogg`],
  },
  rain_concrete: {
    group: 'weather',
    oldLayer: 'rain_asphalt',
    files: [`${WORLD_REVIEW}/textures/rain_concrete.ogg`],
  },
  rain_glass: {
    group: 'weather',
    oldLayer: 'rain_on_glass',
    files: [`${WORLD_REVIEW}/textures/rain_glass.ogg`],
  },
  drips: { group: 'weather', oldLayer: 'drips', files: [`${WORLD_REVIEW}/textures/drips.ogg`] },
  shaft_wind: {
    group: 'weather',
    oldLayer: 'wind_gantry',
    files: [`${WORLD_REVIEW}/textures/shaft_wind.ogg`],
  },
  thunder: { group: 'weather', oldLayer: null, files: [`${WORLD_REVIEW}/textures/thunder.ogg`] },
  distant_machinery: {
    group: 'machine',
    oldLayer: 'maglev_pass',
    files: [1, 2, 3, 4].map((i) => `${WORLD_REVIEW}/machines/distant_machinery_${i}.ogg`),
  },
};

const NOISE_COLORS: readonly NoiseColor[] = ['white', 'pink', 'brown', 'crackle', 'sparse'];
const PREVIEW_SECONDS = 3.5;

function makeNoiseMap(ctx: BaseAudioContext): Map<NoiseColor, AudioBuffer> {
  const map = new Map<NoiseColor, AudioBuffer>();
  const len = Math.floor(ctx.sampleRate * 3);
  for (let i = 0; i < NOISE_COLORS.length; i++) {
    const color = NOISE_COLORS[i] as NoiseColor;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    fillNoise(buf.getChannelData(0), color, 177 + i * 31);
    map.set(color, buf);
  }
  return map;
}

function sectionTitle(group: string, scope: string): string {
  if (group === 'enemy') return `World · enemy (${scope})`;
  if (group === 'machine') return 'World · machine';
  if (group === 'weather') return 'World · weather (review)';
  return `Combat · ${group}`;
}

export function showSoundComparison(audio: AudioEngine) {
  const banner = document.querySelector('[data-testid="review-banner"]');
  if (!banner) return;
  const list = h('select', { 'aria-label': 'Sound effect' });
  const groups = new Map<string, HTMLOptGroupElement>();
  const groupFor = (label: string) => {
    let el = groups.get(label);
    if (!el) {
      el = document.createElement('optgroup');
      el.label = label;
      groups.set(label, el);
      list.append(el);
    }
    return el;
  };
  for (const [name, def] of Object.entries(SAMPLES)) {
    const tag = def.reviewOnly ? ' [review-only]' : '';
    groupFor(sectionTitle(def.group, def.scope)).append(new Option(`${def.group} · ${name}${tag}`, name));
  }
  for (const [name, cand] of Object.entries(WORLD_REVIEW_CANDIDATES)) {
    groupFor(sectionTitle(cand.group, 'review')).append(
      new Option(`${cand.group} · ${name} [review-only]`, name),
    );
  }

  const button = h('button', { type: 'button', text: 'OLD' });
  const label = h('span', { 'aria-live': 'polite' });
  let next: number | null = null;
  let stopActive: (() => void) | null = null;
  let noiseMap: Map<NoiseColor, AudioBuffer> | null = null;
  const decodedCache = new Map<string, AudioBuffer>();

  const stopPreview = () => {
    stopActive?.();
    stopActive = null;
  };

  const resetForSelection = () => {
    stopPreview();
    const cand = WORLD_REVIEW_CANDIDATES[list.value];
    next = cand && cand.oldLayer === null ? 0 : null;
    list.dataset.take = '0';
    button.textContent = next === null ? 'OLD' : 'NEW 1';
    label.textContent = '';
  };

  async function auditionCandidate(cand: ReviewCandidate, variant: number | null): Promise<boolean> {
    const ctx = audio.context;
    if (!ctx) return false;
    stopPreview();
    const target = audio.musicInput ?? ctx.destination;
    const now = ctx.currentTime;
    const env = new GainNode(ctx, { gain: 0.0001 });
    env.connect(target);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.6, now + 0.04);
    env.gain.setValueAtTime(0.6, now + PREVIEW_SECONDS - 0.15);
    env.gain.linearRampToValueAtTime(0.0001, now + PREVIEW_SECONDS);

    if (variant === null) {
      const def = LAYERS.find((layer) => layer.id === cand.oldLayer);
      if (!def) {
        env.disconnect();
        return false;
      }
      noiseMap ??= makeNoiseMap(ctx);
      const silent = new GainNode(ctx, { gain: 0 });
      const voices = new AmbienceVoices({
        context: ctx,
        rnd: mulberry32(177),
        noise: noiseMap,
        char: { hall: 0, room: 0, preDelay: 0, metal: 0, delay: 0, plink: 1 },
        ambBus: env,
        ambRevIn: silent,
        ambDelIn: silent,
      });
      const voice = voices.startLayer(def, now);
      voice.out.gain.setValueAtTime(def.recipe.level, now);
      if (def.recipe.kind === 'grains') {
        voice.nextAt = now + 0.08;
        for (let i = 0; i < 18; i++) voices.scheduleGrains(voice, def.recipe, now + i * 0.18);
      }
      const timer = window.setTimeout(() => stopPreview(), PREVIEW_SECONDS * 1000 + 80);
      stopActive = () => {
        window.clearTimeout(timer);
        voices.stopLayer(voice);
        env.disconnect();
        silent.disconnect();
      };
      return true;
    }

    const file = cand.files[variant % cand.files.length];
    if (!file) {
      env.disconnect();
      return false;
    }
    let buffer = decodedCache.get(file);
    if (!buffer) {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}${file}`);
        if (!res.ok) {
          env.disconnect();
          return false;
        }
        buffer = await ctx.decodeAudioData(await res.arrayBuffer());
        decodedCache.set(file, buffer);
      } catch {
        env.disconnect();
        return false;
      }
    }
    const src = new AudioBufferSourceNode(ctx, { buffer, loop: cand.group === 'weather' });
    src.connect(env);
    src.start(now);
    const dur =
      cand.group === 'weather' ? PREVIEW_SECONDS : Math.min(PREVIEW_SECONDS, buffer.duration + 0.05);
    src.stop(now + dur);
    const timer = window.setTimeout(() => stopPreview(), dur * 1000 + 80);
    stopActive = () => {
      window.clearTimeout(timer);
      stopSafely(src);
      src.disconnect();
      env.disconnect();
    };
    return true;
  }

  list.onchange = resetForSelection;
  const playNext = async () => {
    await audio.unlock();
    const name = list.value;
    const def = SAMPLES[name];
    if (def) {
      stopPreview();
      if (!audio.audition?.(name, next)) {
        label.textContent = 'Unavailable. Try again.';
        return;
      }
      label.textContent = next === null ? 'Generated' : `Take ${next + 1}`;
      if (next === null) {
        next = Number(list.dataset.take ?? 0);
        button.textContent = `NEW ${next + 1}`;
      } else {
        list.dataset.take = String((next + 1) % def.variants);
        next = null;
        button.textContent = 'OLD';
      }
      return;
    }
    const cand = WORLD_REVIEW_CANDIDATES[name];
    if (!cand || !(await auditionCandidate(cand, next))) {
      label.textContent = 'Unavailable. Try again.';
      return;
    }
    label.textContent = next === null ? 'Generated' : `Take ${next + 1}`;
    if (next === null) {
      next = Number(list.dataset.take ?? 0);
      button.textContent = `NEW ${next + 1}`;
    } else if (cand.oldLayer === null) {
      next = (next + 1) % cand.files.length;
      list.dataset.take = String(next);
      button.textContent = `NEW ${next + 1}`;
    } else {
      list.dataset.take = String((next + 1) % cand.files.length);
      next = null;
      button.textContent = 'OLD';
    }
  };
  // A recording may still be loading: a second click then would switch twice.
  button.onclick = async () => {
    button.disabled = true;
    try {
      await playNext();
    } finally {
      button.disabled = false;
    }
  };
  const row = h('div', {}, list, button, label);
  row.style.cssText = 'display:flex;align-items:center;gap:8px;padding:6px;max-width:90vw;flex-wrap:wrap';
  banner.prepend(row);
}

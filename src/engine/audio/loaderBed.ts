type Levels = { muted: boolean; master: number; ambience: number };

/** A quiet mains hum and band-limited hiss, sharing the game's audio context. */
export function playLoaderBed(ctx: BaseAudioContext, levels: Levels) {
  const level = levels.muted ? 0 : levels.master * levels.ambience;
  if (!level) return () => {};
  const bus = ctx.createGain();
  const now = ctx.currentTime;
  bus.gain.setValueAtTime(0, now);
  bus.gain.linearRampToValueAtTime(0.018 * level, now + 0.12);
  bus.connect(ctx.destination);
  const hum = ctx.createOscillator();
  hum.frequency.value = 94;
  hum.connect(bus);
  const hiss = ctx.createBufferSource();
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 17;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    data[i] = (seed / 2147483648) * 0.45;
  }
  hiss.buffer = buffer;
  hiss.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1800;
  hiss.connect(filter).connect(bus);
  hum.start();
  hiss.start();
  let finished = false;
  return (at = ctx.currentTime) => {
    if (finished) return;
    finished = true;
    if (ctx.state === 'suspended' && at === ctx.currentTime) {
      bus.disconnect();
      hum.stop();
      hiss.stop();
      return;
    }
    bus.gain.cancelScheduledValues(at);
    bus.gain.setValueAtTime(0.018 * level * Math.min(1, (at - now) / 0.12), at);
    bus.gain.linearRampToValueAtTime(0, at + 0.42);
    hum.onended = () => bus.disconnect();
    hum.stop(at + 0.43);
    hiss.stop(at + 0.43);
  };
}

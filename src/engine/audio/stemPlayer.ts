interface Slot {
  name: string;
  calm: readonly string[];
  combat: readonly string[];
}
interface Target {
  state: 'silent' | 'calm' | 'combat' | 'boss' | 'hub' | 'title';
  gains: readonly [number, number, number];
  collapsed: boolean;
}
interface Voice {
  source: AudioBufferSourceNode;
  gain: GainNode;
  channel: 0 | 1 | 2;
}
const clamp = (n: number) => Math.max(0, Math.min(1, n));

/** Optional owner-supplied music. Caller owns the unlocked context and session. */
export function createStemPlayer(
  ctx: BaseAudioContext,
  read = async (file: string): Promise<AudioBuffer | null> => {
    const res = await fetch(`./music/${file}`);
    if (!res.ok || res.headers.get('content-type')?.includes('text/html')) return null;
    const data = await res.arrayBuffer();
    return data.byteLength <= 1500000 ? ctx.decodeAudioData(data) : null;
  },
  destination: AudioNode = ctx.destination,
) {
  const bus = ctx.createGain();
  bus.gain.value = 0.7;
  bus.connect(destination);
  const mismatches = new Set<string>();
  let volume = 0.7,
    duck = 1;
  let voices: Voice[] = [];
  let current = '',
    state: Target['state'] = 'silent',
    ended = false,
    request = 0;
  const live = new Set<Voice>();
  const resident = new Map<AudioBuffer, string>();
  const bytes = (b: AudioBuffer) => b.length * b.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;
  function decodedBytes() {
    let total = 0;
    for (const b of resident.keys()) total += bytes(b);
    return total;
  }
  const cache = new Map<string, Promise<AudioBuffer | null>>();
  async function first(files: readonly string[], id: number) {
    for (const file of files) {
      if (id !== request || ended || !volume) return null;
      let pending = cache.get(file);
      if (!pending) {
        pending = read(file)
          .catch(() => null)
          .then((buffer) => {
            if (buffer) cache.delete(file);
            return buffer;
          });
        cache.set(file, pending);
      }
      const b = await pending;
      if (b) return { file, buffer: b };
    }
    return null;
  }
  // Admit whole slots together. Fading sources retain their pin until the audio clock stops them.
  function admit(entries: { file: string; buffer: AudioBuffer }[]) {
    const next = new Map(resident);
    let total = decodedBytes();
    for (const { file, buffer } of entries) {
      if (!next.delete(buffer)) total += bytes(buffer);
      next.set(buffer, file);
    }
    const pinned = new Set([...live].map((v) => v.source.buffer));
    for (const e of entries) pinned.add(e.buffer);
    for (const b of next.keys()) {
      if (total <= 80000000) break;
      if (pinned.has(b)) continue;
      next.delete(b);
      total -= bytes(b);
    }
    if (total > 80000000) {
      console.warn('Music slot exceeds the decoded buffer budget');
      return false;
    }
    for (const [b, file] of resident) if (!next.has(b)) cache.delete(file);
    resident.clear();
    for (const [b, file] of next) resident.set(b, file);
    for (const { file, buffer } of entries) cache.set(file, Promise.resolve(buffer));
    return true;
  }
  function ramp(voice: Voice, value: number, now: number, seconds: number) {
    const param = voice.gain.gain;
    param.cancelAndHoldAtTime(now);
    param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(value, now + seconds);
  }
  function retire(now: number, seconds: number) {
    for (const voice of voices) {
      ramp(voice, seconds === 1.1 ? 0.0001 : 0, now, seconds);
      voice.source.stop(now + (seconds + 0.1));
    }
    voices = [];
    current = '';
  }
  function target(channel: Voice['channel'], next: Target) {
    if (channel !== 1 && voices.length === 1 && next.state !== 'silent') return 1;
    return next.gains[channel];
  }
  function setState(next: Target) {
    if (ended) return;
    if (next.collapsed) {
      ended = true;
      for (const v of live) {
        ramp(v, 0, ctx.currentTime, 0.35);
        v.source.stop(ctx.currentTime + 0.35);
      }
      voices = [];
      resident.clear();
      cache.clear();
      return;
    }
    if (next.state === state) return;
    const seconds = next.state === 'silent' ? 0.35 : next.state === 'boss' ? 2.5 : state === 'boss' ? 4 : 1.5;
    const now = ctx.currentTime;
    for (const v of voices) ramp(v, target(v.channel, next), now, seconds);
    state = next.state;
  }
  return {
    decodedBytes,
    mismatch: (slot: string) => mismatches.has(slot),
    setState,
    setVolume(master: number, music: number) {
      volume = clamp(master) * clamp(music);
      bus.gain.setTargetAtTime(volume * duck, ctx.currentTime, 0.08);
    },
    setDuck(dialogue: boolean, menu: boolean) {
      const factor = dialogue ? 0.4 : menu ? 0.6 : 1;
      if (duck === factor) return;
      bus.gain.setTargetAtTime(volume * factor, ctx.currentTime, factor < duck ? 0.25 : 0.8);
      duck = factor;
    },
    async playSlot(slot: Slot, next: Target) {
      const id = ++request;
      if (ended || next.collapsed || next.state === 'silent') {
        setState(next);
        return;
      }
      if (!volume) return;
      const key = JSON.stringify(slot);
      if (key === current) {
        setState(next);
        return;
      }
      const [calm, combat] = await Promise.all([first(slot.calm, id), first(slot.combat, id)]);
      if (id !== request || ended || !volume) return;
      if (!admit([calm, combat].filter((e) => e !== null))) return;
      if (
        calm &&
        combat &&
        Math.abs(calm.buffer.duration - combat.buffer.duration) > 0.001 &&
        !mismatches.has(slot.name)
      ) {
        mismatches.add(slot.name);
        console.warn(
          `Music stem length mismatch in ${slot.name}: ${calm.buffer.duration}s and ${combat.buffer.duration}s`,
        );
      }
      const now = ctx.currentTime;
      const fade = next.state === 'boss' ? 2.5 : state === 'boss' ? 4 : 1.1;
      retire(now, fade);
      if (!calm && !combat) return;
      function start(buffer: AudioBuffer, channel: Voice['channel']) {
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        source.loop = true;
        gain.gain.value = 0;
        source.connect(gain);
        gain.connect(bus);
        const voice = { source, gain, channel };
        live.add(voice);
        source.onended = () => {
          live.delete(voice);
          source.disconnect();
          gain.disconnect();
        };
        voices.push(voice);
        source.start(now);
      }
      if (calm) start(calm.buffer, slot.name === 'boss' ? 2 : 0);
      if (combat) start(combat.buffer, 1);
      for (const v of voices) ramp(v, target(v.channel, next), now, fade);
      current = key;
      state = next.state;
    },
    dispose() {
      ended = true;
      for (const v of live) v.source.stop();
      voices = [];
      resident.clear();
      bus.disconnect();
      cache.clear();
    },
  };
}

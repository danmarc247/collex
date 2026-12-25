// Fundamental, syllable length (ms), vocal tract scale, vowel sequence, pitch sweep, aspiration.
type Style = readonly [number, number, number, string, number, number];
export const styles: Readonly<Record<string, Style>> = {
  'MARGUERITE OKONKWO-BELL': [178, 106, 0.93, 'aoeu', -0.18, 0.16],
  'DR. MAREN SOLIS': [226, 93, 1.12, 'ieoa', 0.13, 0.24],
  'PHILIPPA MARROW': [202, 78, 1.19, 'aeie', -0.25, 0.07],
  'ODALYS FRAME': [264, 87, 1.07, 'oiau', 0.29, 0.14],
  'TEDDY VASQUEZ-MOLL': [156, 75, 1.04, 'eiau', 0.34, 0.21],
  'SUNIL ABERNATHY-KOWAL': [121, 123, 0.86, 'ouao', -0.12, 0.14],
  'LUDO FENNIMORE': [192, 71, 1.2, 'iuea', 0.23, 0.06],
  'VESPER KROLL': [142, 111, 0.98, 'auoe', -0.31, 0.32],
  'PELL HARGREAVE': [166, 84, 0.87, 'aeou', 0.28, 0.26],
  'ANSELM TERN': [113, 103, 1.06, 'eoue', -0.07, 0.04],
  'THE PALE SOVEREIGN': [87, 151, 0.76, 'uoua', -0.27, 0.28],
  'K-04': [246, 74, 0.94, 'ioui', 0, 0],
  'K-03': [183, 91, 0.82, 'oeuo', 0, 0],
  'DECK LOG': [132, 81, 1.28, 'eieo', 0, 0.03],
  INTERCOM: [215, 86, 1.34, 'aeia', -0.1, 0.34],
  TELESCREEN: [296, 76, 1.17, 'ioei', 0.19, 0.1],
  BENEDIKT: [102, 142, 0.88, 'auuo', -0.21, 0.23],
  BRAM: [128, 92, 0.8, 'aoae', -0.34, 0.1],
  'CORMAC IDOWU': [235, 82, 0.96, 'iuoi', -0.07, 0.09],
  'SUMP SWEEPER': [145, 119, 0.9, 'uaeo', -0.24, 0.3],
  'CRATE COURIER': [206, 79, 1.08, 'aeio', 0.21, 0.12],
  'OFFSHIFT RUNNER': [172, 115, 1.02, 'ouie', -0.11, 0.27],
  DAGNY: [216, 114, 1.02, 'uaie', 0.22, 0.19],
  HOLLIS: [153, 97, 1.1, 'oaue', -0.14, 0.3],
  INES: [279, 96, 1.16, 'eiou', -0.23, 0.18],
  KAZ: [187, 79, 0.91, 'auai', 0.37, 0.26],
  LUCIUS: [148, 125, 1.01, 'oeio', 0.09, 0.09],
  MIRELA: [236, 104, 1.13, 'aiea', -0.35, 0.2],
  NADIA: [248, 116, 0.98, 'ouie', 0.17, 0.32],
  OCTAVIA: [195, 128, 1.08, 'eaoa', -0.18, 0.12],
  PETRUS: [109, 89, 0.95, 'oaui', 0.21, 0.18],
  WINNIE: [314, 83, 1.23, 'iaei', 0.33, 0.22],
  YSOLDE: [169, 139, 1.06, 'uoea', 0.14, 0.35],
};

export const rate = 22050;
const vowels: Record<string, [number, number]> = {
  a: [780, 1200],
  e: [520, 1840],
  i: [330, 2260],
  o: [510, 910],
  u: [360, 780],
};

// Excite damped vocal resonances with a pulse train and a puff of air at the attack.
function resonance(hz: number, bandwidth: number) {
  const r = Math.exp((-Math.PI * bandwidth) / rate);
  const angle = (2 * Math.PI * hz) / rate;
  const feedback = 2 * r * Math.cos(angle);
  const level = Math.sin(angle);
  let prev = 0,
    older = 0;
  return (input: number) => {
    const value = input * level + feedback * prev - r * r * older;
    older = prev;
    prev = value;
    return value;
  };
}

export function syllable([pitch, ms, scale, palette, bend, air]: Style, variant: number) {
  const [low, high] = vowels[palette.charAt(variant % palette.length)] ?? [500, 1500];
  const f1 = resonance(low * scale, 110);
  const f2 = resonance(high * scale, 145);
  const f3 = resonance(2680 * scale, 220);
  const base = pitch * 2 ** ((((variant * 7) % 11) - 5) / 24);
  const samples = new Float32Array(Math.round((rate * ms) / 1000));
  let phase = 1,
    seed = variant + 1,
    peak = 0.001;
  for (let i = 0; i < samples.length; i++) {
    const t = i / samples.length;
    phase += (base * (1 + bend * (t - 0.5))) / rate;
    const pulse = phase >= 1 ? 1 : 0;
    phase -= pulse;
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    const excitation = pulse + air * (seed / 2147483648) * (0.075 + 0.6 * Math.max(0, 1 - t * 5));
    const tone = f1(excitation) + 0.48 * f2(excitation) + 0.12 * f3(excitation);
    const attack = Math.min(1, t * 5);
    const envelope = attack * attack * (3 - 2 * attack) * Math.min(1, (1 - t) * 2.8);
    samples[i] = tone * envelope;
    peak = Math.max(peak, Math.abs(tone * envelope));
  }
  for (let i = 0; i < samples.length; i++) samples[i] = ((samples[i] ?? 0) * 0.08) / peak;
  return samples;
}

/** Heard only when a speaker has no entry above, which is a mistake in the story: it is reported. */
const stranger: Style = [160, 100, 1, 'aoie', 0.1, 0.2];
const strangers = new Set<string>();

function styleOf(name: string): Style {
  const style = Object.hasOwn(styles, name) ? styles[name] : undefined;
  if (style) return style;
  if (!strangers.has(name)) {
    strangers.add(name);
    console.error(`Speaker "${name}" has no voice in dialogueVoice.ts`);
  }
  return stranger;
}

const syllableBuffers = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();

function getSyllableBuffer(ctx: BaseAudioContext, name: string, variant: number): AudioBuffer {
  let byKey = typeof ctx === 'object' && ctx !== null ? syllableBuffers.get(ctx) : undefined;
  if (!byKey && typeof ctx === 'object' && ctx !== null) {
    byKey = new Map();
    syllableBuffers.set(ctx, byKey);
  }
  const key = `${name}\0${variant}`;
  const cached = byKey?.get(key);
  if (cached) return cached;
  const samples = syllable(styleOf(name), variant);
  const buffer = ctx.createBuffer(1, samples.length, rate);
  buffer.copyToChannel(samples, 0);
  byKey?.set(key, buffer);
  return buffer;
}

export function createDialogueVoice(bus: GainNode) {
  const ctx = bus.context;
  let active: AudioBufferSourceNode | undefined;
  let speaker: string | null = null;
  let next = 0,
    index = 0;
  let gain: GainNode;
  function stop() {
    if (active) {
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, 0.001);
      active.stop(now + 0.005);
      active = undefined;
    }
    speaker = null;
    next = index = 0;
  }
  return (name: string | null, glyph = '') => {
    if (name !== speaker) stop();
    if (!name) return;
    speaker = name;
    const now = ctx.currentTime;
    if (/[.,!?;:…]/u.test(glyph)) {
      next = Math.max(next, now + 0.065);
      return;
    }
    if (now < next || !/[\p{L}\p{N}]/u.test(glyph)) return;
    const variant = ((glyph.codePointAt(0) ?? 0) + index++ * 5) % 12;
    const buffer = getSyllableBuffer(ctx, name, variant);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const envelope = ctx.createGain();
    gain = envelope;
    envelope.connect(bus);
    source.connect(envelope);
    source.onended = () => {
      source.disconnect();
      envelope.disconnect();
      if (active === source) active = undefined;
    };
    source.start(now);
    active = source;
    next = now + buffer.duration + (variant % 3) * 0.006;
  };
}

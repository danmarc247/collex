import { expect, test, vi } from 'vitest';
import { AudioEngineCore } from '../../src/engine/audio/engine';
import { createSampleBank } from '../../src/engine/audio/samples/bank';
import { COMBAT_SAMPLES } from '../../src/engine/audio/samples/combat.data';
import { SAMPLES, type SampleDef } from '../../src/engine/audio/samples/manifest';
import { showSoundComparison } from '../../src/game/overlays/soundComparison';

function fixture(
  read: (path: string) => Promise<ArrayBuffer>,
  table: Readonly<Record<string, SampleDef>> = { swing_halberd: COMBAT_SAMPLES.swing_halberd as SampleDef },
) {
  const ctx = new OfflineAudioContext(1, 24000, 48000);
  const samples = createSampleBank({ context: ctx, read, table });
  const engine = new AudioEngineCore({
    ctx,
    samples,
    limiter: { connectFrom: (src) => src.connect(ctx.destination), connectTo: () => {}, dispose: () => {} },
  });
  return { ctx, engine, samples };
}

// Scenario: Missing file
test('a failed download leaves a generated halberd voice on the output', async () => {
  const { ctx, engine, samples } = fixture(async () => {
    throw Error('missing');
  });
  await engine.unlock();
  await vi.waitFor(() => expect(samples.stats().loading).toBe(0));
  expect(engine.play('swing_halberd', null)).toBe(true);
  const pcm = (await ctx.startRendering()).getChannelData(0);
  expect(pcm.some((x) => Math.abs(x) > 0.01)).toBe(true);
  expect(engine.errors).toBe(0);
  engine.dispose();
});

test('the comparison alternates the generated voice and successive decoded takes', async () => {
  const { engine, samples } = fixture(async (path) => (await fetch(`/${path}`)).arrayBuffer());
  const banner = document.createElement('aside');
  banner.dataset.testid = 'review-banner';
  document.body.append(banner);
  try {
    showSoundComparison(engine);
    const list = banner.querySelector('select');
    const button = banner.querySelector('button');
    if (!list || !button) throw Error('Missing comparison controls');
    list.value = 'swing_halberd';
    button.click();
    await vi.waitFor(() => expect(samples.stats().decoded).toBe(4));
    for (const label of ['NEW 1', 'OLD', 'NEW 2']) {
      expect(button.textContent).toBe(label);
      button.click();
      await vi.waitFor(() => expect(button.textContent).not.toBe(label));
    }
    expect(engine.stats().oneShotsBusy).toBe(4);
  } finally {
    engine.dispose();
    banner.remove();
  }
});

test('the comparison lists world enemy, machine, and weather cues and alternates old vs new', async () => {
  const table: Record<string, SampleDef> = {
    move_standin: SAMPLES.move_standin as SampleDef,
    ballast_tink: SAMPLES.ballast_tink as SampleDef,
    telegraph_runner: SAMPLES.telegraph_runner as SampleDef,
  };
  const { engine, samples } = fixture(async (path) => (await fetch(`/${path}`)).arrayBuffer(), table);
  const banner = document.createElement('aside');
  banner.dataset.testid = 'review-banner';
  document.body.append(banner);
  try {
    showSoundComparison(engine);
    const list = banner.querySelector('select');
    const button = banner.querySelector('button');
    if (!list || !button) throw Error('Missing comparison controls');
    const values = new Set(Array.from(list.options, (o) => o.value));
    for (const key of [
      'swing_halberd',
      'move_standin',
      'ballast_tink',
      'telegraph_runner',
      'rain_metal',
      'drips',
      'thunder',
    ]) {
      expect(values.has(key), `missing ${key} in sound-comparison`).toBe(true);
    }

    // World enemy cue (sector-scoped, loaded via preview)
    list.value = 'move_standin';
    list.dispatchEvent(new Event('change'));
    expect(button.textContent).toBe('OLD');
    button.click();
    await vi.waitFor(() => expect(samples.stats().decoded).toBeGreaterThanOrEqual(4));
    expect(button.textContent).toBe('NEW 1');
    // The recordings of another place are decoded only now: until then the button asks to try again.
    await vi.waitFor(
      () => {
        if (button.textContent === 'NEW 1') button.click();
        expect(button.textContent).toBe('OLD');
      },
      { timeout: 10_000 },
    );

    // World weather review candidate (old procedural layer vs new Ogg Opus loop)
    list.value = 'rain_metal';
    list.dispatchEvent(new Event('change'));
    expect(button.textContent).toBe('OLD');
    button.click();
    // Impatient clicks while it loads do not switch the button again.
    button.click();
    await vi.waitFor(() => expect(button.textContent).toBe('NEW 1'));
    await vi.waitFor(
      () => {
        if (button.textContent === 'NEW 1') button.click();
        expect(button.textContent).toBe('OLD');
      },
      { timeout: 10_000 },
    );
  } finally {
    engine.dispose();
    banner.remove();
  }
});

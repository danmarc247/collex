import { describe, expect, test } from 'vitest';
import {
  buildTerminalReadModel,
  NativeCanvasWorldSpaceUIAdapter,
  TerminalPresentationController,
} from '../../../src/game/worldUi';

describe('world-space UI: NativeCanvasWorldSpaceUIAdapter', () => {
  test('performs zero GPU texture uploads during idle frames when presentation revision is unchanged', () => {
    const adapter = new NativeCanvasWorldSpaceUIAdapter({ width: 1024, height: 768 });
    adapter.mount();

    const ctrl = new TerminalPresentationController(buildTerminalReadModel(null));
    adapter.update(ctrl.getSnapshot(), 0);
    expect(adapter.getTextureUploadCount()).toBe(1);

    // 60 consecutive idle frames with advancing shader time -> 0 additional texture uploads
    for (let i = 1; i <= 60; i++) {
      adapter.update(ctrl.getSnapshot(), i / 60);
    }
    expect(adapter.getTextureUploadCount()).toBe(1);
    expect(adapter.screenMaterial.uTime.value).toBeCloseTo(1, 3);

    // State change triggers exactly 1 upload
    ctrl.activate();
    adapter.update(ctrl.getSnapshot(), 1.1);
    expect(adapter.getTextureUploadCount()).toBe(2);
    expect(adapter.getHitTargets().length).toBe(4);

    // Resize forces 1 redraw on next update
    adapter.resize(512, 384);
    adapter.update(ctrl.getSnapshot(), 1.2);
    expect(adapter.getTextureUploadCount()).toBe(3);

    // Dispose marks disposed and ignores further updates
    adapter.dispose();
    expect(adapter.isDisposed()).toBe(true);
    ctrl.applyAction({ type: 'down' }, true);
    adapter.update(ctrl.getSnapshot(), 1.3);
    expect(adapter.getTextureUploadCount()).toBe(3);
  });

  test('propagates reducedMotion and Entropy uniforms cleanly', () => {
    const adapter = new NativeCanvasWorldSpaceUIAdapter();
    adapter.mount();
    const ctrl = new TerminalPresentationController(
      { ...buildTerminalReadModel(null), entropy: 70 },
      { narrativeExperimentEnabled: true, reducedMotion: true },
    );
    ctrl.activate();
    adapter.update(ctrl.getSnapshot(), 2.5);

    expect(adapter.screenMaterial.uReducedMotion.value).toBe(1);
    expect(adapter.screenMaterial.uEntropy.value).toBeCloseTo(0.7, 3);
    expect(adapter.screenMaterial.uFocus.value).toBe(1);

    adapter.dispose();
  });
});

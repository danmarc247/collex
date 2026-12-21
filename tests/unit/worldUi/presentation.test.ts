import { describe, expect, test } from 'vitest';
import {
  buildTerminalReadModel,
  classifyEntropyBand,
  TerminalPresentationController,
  type TerminalReadModel,
} from '../../../src/game/worldUi';

function makeModel(overrides: Partial<TerminalReadModel> = {}): TerminalReadModel {
  return {
    ...buildTerminalReadModel(null),
    clearanceLevel: 5,
    integrity: 94,
    integrityMax: 100,
    compliance: 92,
    entropy: 8,
    ...overrides,
  };
}

describe('world-space UI: TerminalPresentationController', () => {
  test('transitions through Idle, Proximity, Active, all 3 read-only submenus, and Disconnect', () => {
    const ctrl = new TerminalPresentationController(makeModel());
    expect(ctrl.getSnapshot().state).toBe('idle');

    ctrl.setProximity(true);
    expect(ctrl.getSnapshot().state).toBe('proximity');

    ctrl.activate();
    expect(ctrl.getSnapshot().state).toBe('active');
    expect(ctrl.getSnapshot().menu).toBe('root');

    // Open Operational Record (index 0)
    expect(ctrl.applyAction({ type: 'confirm' }, true)).toBe('handled');
    expect(ctrl.getSnapshot().menu).toBe('operational_record');

    // Return to root
    expect(ctrl.applyAction({ type: 'back' }, true)).toBe('handled');
    expect(ctrl.getSnapshot().menu).toBe('root');

    // Move down to Equipment Register (index 1) and confirm
    ctrl.applyAction({ type: 'down' }, true);
    ctrl.applyAction({ type: 'confirm' }, true);
    expect(ctrl.getSnapshot().menu).toBe('equipment_register');

    // Back to root, select Sector Directives (index 2)
    ctrl.applyAction({ type: 'back' }, true);
    ctrl.applyAction({ type: 'select_index', index: 2 }, true);
    expect(ctrl.getSnapshot().menu).toBe('sector_directives');

    // Back to root, select Disconnect (index 3)
    ctrl.applyAction({ type: 'back' }, true);
    expect(ctrl.applyAction({ type: 'select_index', index: 3 }, true)).toBe('disconnected');
    expect(ctrl.getSnapshot().state).toBe('proximity');
  });

  test('maps Entropy into four narrative bands while keeping authoritative gameplay numbers accurate', () => {
    expect(classifyEntropyBand(0)).toBe('low');
    expect(classifyEntropyBand(25)).toBe('moderate');
    expect(classifyEntropyBand(55)).toBe('high');
    expect(classifyEntropyBand(85)).toBe('extreme');

    const ctrl = new TerminalPresentationController(makeModel({ entropy: 90, compliance: 41 }), {
      narrativeExperimentEnabled: true,
    });
    ctrl.activate();
    const extremeSnap = ctrl.getSnapshot();
    expect(extremeSnap.entropyBand).toBe('extreme');
    expect(extremeSnap.narrativeFragment).toBe('THIS INTERFACE WAS NOT INTENDED FOR YOU');
    expect(extremeSnap.readModel.entropy).toBe(90);
    expect(extremeSnap.readModel.compliance).toBe(41);

    // Feature flag defaults to OFF and hides narrative fragments without altering authoritative data
    const defaultCtrl = new TerminalPresentationController(makeModel({ entropy: 90 }));
    expect(defaultCtrl.getSnapshot().narrativeExperimentEnabled).toBe(false);
    expect(defaultCtrl.getSnapshot().narrativeFragment).toBeNull();
    expect(defaultCtrl.getSnapshot().readModel.entropy).toBe(90);

    // Turning flag off on an enabled controller hides fragments cleanly
    ctrl.setNarrativeExperimentEnabled(false);
    const disabledSnap = ctrl.getSnapshot();
    expect(disabledSnap.narrativeFragment).toBeNull();
    expect(disabledSnap.readModel.entropy).toBe(90);
  });

  test('tracks dirty revision only when visible state changes and honors reducedMotion', () => {
    const model = makeModel();
    const ctrl = new TerminalPresentationController(model, { reducedMotion: false });
    const rev1 = ctrl.getSnapshot().revision;

    // Identical read model produces zero revision bump
    ctrl.setReadModel(makeModel());
    expect(ctrl.getSnapshot().revision).toBe(rev1);

    // Reduced motion toggle bumps revision cleanly
    ctrl.setReducedMotion(true);
    expect(ctrl.getSnapshot().reducedMotion).toBe(true);
    expect(ctrl.getSnapshot().revision).toBe(rev1 + 1);
  });
});

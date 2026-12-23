import type { Sector2ZoneIdContract } from '../../sim/content/contracts';
import type { OutpostPanelCallbacks } from './contracts';
import { createHubBountyPanel } from './hubBountyPanel';
import type { OutpostPanelKind } from './overlayMachine';
import { createStashPanel } from './stashPanel';
import type { HudIntents } from './state';
import { type CalibrationBenchPanel, createCalibrationBenchPanel } from './stations/calibrationBench';
import { createTelemetryWallPanel } from './telemetryWallPanel';

export function createOutpostPanels(
  el: HTMLElement,
  intents: HudIntents,
  closeOutpostFromWidget: (kind: OutpostPanelKind) => void,
  outpostCallbacks?: OutpostPanelCallbacks,
) {
  let currentOutpostCallbacks: OutpostPanelCallbacks = outpostCallbacks ?? {};
  const stashPanel = createStashPanel(
    {
      onSelectTab: (tab) => currentOutpostCallbacks.stash?.onSelectTab?.(tab),
      onDeposit: (itemId) => currentOutpostCallbacks.stash?.onDeposit?.(itemId),
      onRecover: (id) => currentOutpostCallbacks.stash?.onRecover?.(id),
      onWithdraw: (tab, slot) => currentOutpostCallbacks.stash?.onWithdraw?.(tab, slot),
      onSaveLoadout: (slot) => currentOutpostCallbacks.stash?.onSaveLoadout?.(slot),
      onApplyLoadout: (slot) => currentOutpostCallbacks.stash?.onApplyLoadout?.(slot),
      onQuickPrep: () => currentOutpostCallbacks.stash?.onQuickPrep?.(),
      onBulkScrap: (quote) => currentOutpostCallbacks.stash?.onBulkScrap?.(quote),
      onClose: () => closeOutpostFromWidget('stash'),
    },
    el,
  );
  const hubBountyPanel = createHubBountyPanel(
    {
      onClaim: (bountyId) => currentOutpostCallbacks.bounty?.onClaim?.(bountyId),
      onDeploySector2Zone: (zoneId: Sector2ZoneIdContract) => {
        if (currentOutpostCallbacks.bounty?.onDeploySector2Zone) {
          currentOutpostCallbacks.bounty.onDeploySector2Zone(zoneId);
          return;
        }
        intents.command({ type: 'deploy_sector2_zone', zoneId });
        closeOutpostFromWidget('bounty');
      },
      onClose: () => closeOutpostFromWidget('bounty'),
    },
    el,
  );
  const telemetryWallPanel = createTelemetryWallPanel({
    onClose: () => closeOutpostFromWidget('telemetry'),
    root: el,
    visible: false,
  });
  const calibrationBenchPanel: CalibrationBenchPanel = createCalibrationBenchPanel(
    {
      onApplyReconfiguration: (payload) =>
        currentOutpostCallbacks.calibration?.onApplyReconfiguration?.(payload),
      onSelectProfile: (profileId) => currentOutpostCallbacks.calibration?.onSelectProfile?.(profileId),
      onClose: () => closeOutpostFromWidget('calibration'),
      root: el,
      visible: false,
    },
    el,
  );

  const panels = {
    stash: stashPanel,
    bounty: hubBountyPanel,
    telemetry: telemetryWallPanel,
    calibration: calibrationBenchPanel,
  };
  return {
    stashPanel,
    hubBountyPanel,
    telemetryWallPanel,
    calibrationBenchPanel,
    outpostPanelByKind: (kind: OutpostPanelKind) => panels[kind],
    hideOutpostPanel(kind: OutpostPanelKind, emitUserClose: boolean) {
      panels[kind].setVisible(false);
      if (emitUserClose) currentOutpostCallbacks[kind]?.onClose?.();
    },
    setCallbacks(callbacks: OutpostPanelCallbacks) {
      currentOutpostCallbacks = callbacks;
    },
    dispose() {
      stashPanel.dispose();
      hubBountyPanel.dispose();
      telemetryWallPanel.dispose();
      calibrationBenchPanel.dispose();
    },
  };
}

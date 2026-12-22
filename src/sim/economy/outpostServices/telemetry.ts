/** Telemetry terminal: hazards, sector status and intel logs. */

import { clampLevel } from '../../items';
import { getUnlockedCalibrationTier } from './calibration';
import {
  type CalibrationTier,
  OUTPOST_SERVICE_HUB_IDS,
  type OutpostServiceHubId,
  type OutpostServiceId,
  type StandingTier,
} from './ids';
import type { OutpostHubProgress, OutpostServicesState } from './schemas';
import { OUTPOST_SERVICE_CATALOG, type OutpostServiceDescriptor } from './services.data';
import { isOutpostUnlocked } from './standing';

export type TelemetrySectorStatus = 'locked' | 'nominal' | 'elevated' | 'critical';
export type TelemetrySeverity = 'low' | 'moderate' | 'high' | 'critical';

export interface OutpostHazardIndicator {
  readonly id: string;
  readonly label: string;
  readonly severity: TelemetrySeverity;
  readonly active: boolean;
}

export interface OutpostIntelLog {
  readonly id: string;
  readonly channel: string;
  readonly severity: 'info' | 'warn' | 'alert';
  readonly message: string;
}

export interface OutpostTelemetryEntry {
  readonly hubId: OutpostServiceHubId;
  readonly sector: 2 | 3 | 4 | 5;
  readonly outpostNumber: 'II' | 'III' | 'IV' | 'V';
  readonly label: string;
  readonly serviceId: OutpostServiceId;
  readonly serviceName: string;
  readonly terminalTitle: string;
  readonly sectorName: string;
  readonly unlocked: boolean;
  readonly status: TelemetrySectorStatus;
  readonly standingTier: StandingTier;
  readonly calibrationTier: CalibrationTier | 0;
  readonly maxCalibrationPip: number;
  readonly restockCycle: number;
  readonly hazards: readonly OutpostHazardIndicator[];
  readonly intelLogs: readonly OutpostIntelLog[];
}

export interface OutpostTelemetrySnapshot {
  readonly entries: Readonly<Record<OutpostServiceHubId, OutpostTelemetryEntry>>;
  readonly unlockedCount: number;
  readonly activeHazardCount: number;
  readonly highestCalibrationTier: CalibrationTier | 0;
  readonly recommendedHubId: OutpostServiceHubId;
}

export interface TelemetryQueryContext {
  readonly level: number;
  readonly compliance: number;
  readonly friction: number;
  readonly deaths: number;
  readonly sectorsCleared: number;
}

function buildHazardsForHub(
  hubId: OutpostServiceHubId,
  unlocked: boolean,
  ctx: TelemetryQueryContext,
): OutpostHazardIndicator[] {
  const friction = Math.max(0, Math.min(100, ctx.friction));
  switch (hubId) {
    case 'hub_foundry':
      return [
        {
          id: 'thermal_slag_surge',
          label: 'Thermal Slag Surge',
          severity: friction >= 50 ? 'high' : 'moderate',
          active: unlocked,
        },
        {
          id: 'sodium_arc_vent',
          label: 'Sodium Arc Venting',
          severity: ctx.deaths > 0 ? 'moderate' : 'low',
          active: unlocked && ctx.deaths > 0,
        },
      ];
    case 'hub_gallery':
      return [
        {
          id: 'chromatic_refraction',
          label: 'Chromatic Refraction Shear',
          severity: friction >= 40 ? 'high' : 'moderate',
          active: unlocked,
        },
        {
          id: 'optic_beam_sweep',
          label: 'UV Optic Sweep',
          severity: ctx.compliance >= 60 ? 'high' : 'low',
          active: unlocked && ctx.compliance >= 30,
        },
      ];
    case 'hub_bleach':
      return [
        {
          id: 'bleach_exposure',
          label: 'White-Mode Bleach Exposure',
          severity: friction >= 60 ? 'critical' : 'high',
          active: unlocked,
        },
        {
          id: 'compliance_audit',
          label: 'Compliance Audit Sweep',
          severity: ctx.compliance >= 75 ? 'high' : 'moderate',
          active: unlocked && ctx.compliance > 0,
        },
      ];
    case 'hub_collapse':
      return [
        {
          id: 'paradox_fracture',
          label: 'Signal Collapse Fracture',
          severity: friction >= 50 ? 'critical' : 'high',
          active: unlocked,
        },
        {
          id: 'entropy_overcrit_rift',
          label: 'Friction Rift Feedback',
          severity: friction >= 25 ? 'critical' : 'moderate',
          active: unlocked && friction > 0,
        },
      ];
  }
}

function resolveTelemetryStatus(
  hubId: OutpostServiceHubId,
  unlocked: boolean,
  ctx: TelemetryQueryContext,
): TelemetrySectorStatus {
  if (!unlocked) return 'locked';
  if (hubId === 'hub_collapse' || ctx.friction >= 65) return 'critical';
  if (ctx.friction >= 30 || ctx.deaths >= 2) return 'elevated';
  return 'nominal';
}

function buildIntelLogsForHub(
  spec: OutpostServiceDescriptor,
  progress: OutpostHubProgress,
  unlocked: boolean,
  status: TelemetrySectorStatus,
  ctx: TelemetryQueryContext,
): OutpostIntelLog[] {
  if (!unlocked) {
    return [
      {
        id: `${spec.hubId}:locked`,
        channel: 'GATEWAY',
        severity: 'info',
        message: `${spec.label} sealed until Sector ${spec.outpostNumber} clearance.`,
      },
    ];
  }

  const logs: OutpostIntelLog[] = [
    {
      id: `${spec.hubId}:service`,
      channel: 'SERVICE',
      severity: 'info',
      message: `${spec.serviceName} online (Standing Tier ${progress.standingTier}, Calibration Cap +${spec.maxCalibrationPip}, Cycle #${progress.restockCycle}).`,
    },
    {
      id: `${spec.hubId}:sector`,
      channel: 'SECTOR',
      severity: status === 'critical' ? 'alert' : status === 'elevated' ? 'warn' : 'info',
      message: `${spec.sectorName}: status ${status.toUpperCase()} at Level ${clampLevel(ctx.level)}, Friction ${Math.round(ctx.friction)}, Sectors Cleared ${ctx.sectorsCleared}.`,
    },
  ];

  if (spec.hubId === 'hub_collapse' && ctx.friction <= 0) {
    logs.push({
      id: `${spec.hubId}:paradox_gate`,
      channel: 'PARADOX',
      severity: 'warn',
      message: 'Paradox Foundry dormant: Friction > 0 required for Tier 6 overclock.',
    });
  }
  return logs;
}

/**
 * Builds deterministic live telemetry terminal diagnostics across Outposts II–V
 * from simulation state and run telemetry context.
 */
export function buildOutpostTelemetrySnapshot(
  state: OutpostServicesState,
  ctx: TelemetryQueryContext,
): OutpostTelemetrySnapshot {
  const entries = {} as Record<OutpostServiceHubId, OutpostTelemetryEntry>;
  let unlockedCount = 0;
  let activeHazardCount = 0;
  let highestCalibrationTier: CalibrationTier | 0 = 0;
  let recommendedHubId: OutpostServiceHubId = 'hub_foundry';

  for (const hubId of OUTPOST_SERVICE_HUB_IDS) {
    const spec = OUTPOST_SERVICE_CATALOG[hubId];
    const progress = state.hubs[hubId];
    const unlocked = isOutpostUnlocked(state, hubId);
    const calibrationTier = getUnlockedCalibrationTier(state, hubId);
    const status = resolveTelemetryStatus(hubId, unlocked, ctx);
    const hazards = buildHazardsForHub(hubId, unlocked, ctx);
    const intelLogs = buildIntelLogsForHub(spec, progress, unlocked, status, ctx);

    if (unlocked) {
      unlockedCount += 1;
      recommendedHubId = hubId;
      if (calibrationTier > highestCalibrationTier) {
        highestCalibrationTier = calibrationTier;
      }
      for (const h of hazards) {
        if (h.active) activeHazardCount += 1;
      }
    }

    entries[hubId] = {
      hubId,
      sector: spec.sector,
      outpostNumber: spec.outpostNumber,
      label: spec.label,
      serviceId: spec.serviceId,
      serviceName: spec.serviceName,
      terminalTitle: spec.terminalTitle,
      sectorName: spec.sectorName,
      unlocked,
      status,
      standingTier: progress.standingTier,
      calibrationTier,
      maxCalibrationPip: unlocked ? spec.maxCalibrationPip : 0,
      restockCycle: progress.restockCycle,
      hazards,
      intelLogs,
    };
  }

  return {
    entries,
    unlockedCount,
    activeHazardCount,
    highestCalibrationTier,
    recommendedHubId,
  };
}

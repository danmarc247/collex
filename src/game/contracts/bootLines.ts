/** The telemetry lines of the boot loader. */
import { BUILD_LABEL } from '../../build';

const OUTPOST_TELEMETRY_LINES = [
  'HUB // OUTPOST-04 (PROJECTION_SANCTUARY) — ROTUNDA BUS LOCKED',
  'ENV // SUMP CONDENSATE 04.2C · SODIUM BALLAST NOMINAL',
  'NET // SECTOR ZERO HEX LATTICE · CIPHER RELAY ARMED',
  'OPT // BARREL MONOLITH ARRAY · PARALLAX CALIBRATED',
  'RDY // PERIMETER SEAL NOMINAL · AWAITING OPERATIVE UPLINK',
] as const;

/**
 * Deterministic, pure hard-sci-fi telemetry boot lines for Outpost-04 (`projection_sanctuary`).
 * Zero randomness or wall-clock calls; safe in Node tests and browser boot.
 */
export function getOutpostBootLines(
  hubId = 'projection_sanctuary',
  buildLabel: string = BUILD_LABEL,
): readonly string[] {
  const normalized = hubId
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_');
  const hubHeader =
    normalized === 'PROJECTION_SANCTUARY' || normalized === 'OUTPOST_04'
      ? 'HUB // OUTPOST-04 (PROJECTION_SANCTUARY) — ROTUNDA BUS LOCKED'
      : `HUB // ${normalized} — SECTOR BUS LOCKED`;
  return [
    `[00.04] SYS // ${buildLabel.toUpperCase()} — UNIT K-04 CHASSIS COLD-BOOT`,
    `[00.14] ${hubHeader}`,
    `[00.29] ${OUTPOST_TELEMETRY_LINES[1]}`,
    `[00.47] ${OUTPOST_TELEMETRY_LINES[2]}`,
    `[00.72] ${OUTPOST_TELEMETRY_LINES[3]}`,
    `[00.94] ${OUTPOST_TELEMETRY_LINES[4]}`,
  ];
}

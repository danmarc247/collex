import { z } from 'zod';

export const MUSIC_INSTALLMENTS = ['core', 1, 2, 3, 4, 5] as const;

export const MusicInstallmentSchema = z.union([
  z.literal('core'),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);
export type MusicInstallment = z.infer<typeof MusicInstallmentSchema>;

export const MUSIC_CONTEXTS = ['title', 'hub', 'zone', 'boss', 'extraction'] as const;
export const MusicContextSchema = z.enum(MUSIC_CONTEXTS);
export type MusicContext = z.infer<typeof MusicContextSchema>;

export const MUSIC_LAYER_ROLES = ['bed', 'pulse', 'percussion', 'lead', 'tension', 'boss_phase'] as const;
export const MusicLayerRoleSchema = z.enum(MUSIC_LAYER_ROLES);
export type MusicLayerRole = z.infer<typeof MusicLayerRoleSchema>;

export const MUSIC_FADE_CURVES = ['equal_power', 'exp', 'linear'] as const;
export const MusicFadeCurveSchema = z.enum(MUSIC_FADE_CURVES);
export type MusicFadeCurve = z.infer<typeof MusicFadeCurveSchema>;

export const MusicLoopSchema = z.object({
  id: z.string().min(1),
  file: z.string().min(1),
  installment: MusicInstallmentSchema,
  context: MusicContextSchema,
  tilesets: z.array(z.string().min(1)).optional(),
  bpm: z.number().finite().positive(),
  beatsPerBar: z.number().int().positive(),
  bars: z.number().int().positive(),
  layerRole: MusicLayerRoleSchema,
  tensionRange: z
    .tuple([z.number().finite().min(0).max(1), z.number().finite().min(0).max(1)])
    .refine(([min, max]) => min <= max, {
      message: 'tensionRange min must be <= max',
    }),
  variationGroup: z.string().min(1).optional(),
  weight: z.number().finite().nonnegative(),
  lufsTrimDb: z.number().finite(),
  fadeInBeats: z.number().finite().nonnegative(),
  fadeOutBeats: z.number().finite().nonnegative(),
  fadeCurve: MusicFadeCurveSchema,
  estimatedDecodedBytes: z.number().int().nonnegative().optional(),
  bossPhase: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
});
export type MusicLoopDef = z.infer<typeof MusicLoopSchema>;

export const MusicManifestSchema = z.object({
  version: z.number().int().positive(),
  defaultBpm: z.number().finite().positive(),
  loops: z.array(MusicLoopSchema),
});
export type MusicManifest = z.infer<typeof MusicManifestSchema>;

export const EMPTY_MUSIC_MANIFEST: MusicManifest = Object.freeze({
  version: 1,
  defaultBpm: 110,
  loops: Object.freeze([]) as unknown as MusicLoopDef[],
});

const DEFAULT_SAMPLE_RATE = 48_000;
const STEREO_CHANNELS = 2;
const FLOAT32_BYTES_PER_SAMPLE = 4;

/**
 * Safely parses raw manifest data (object or JSON string) using MusicManifestSchema.
 * Never throws or fetches; returns EMPTY_MUSIC_MANIFEST on missing, empty, or invalid input.
 */
export function parseMusicManifest(raw: unknown): MusicManifest {
  if (raw === null || raw === undefined) {
    return EMPTY_MUSIC_MANIFEST;
  }

  let candidate: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return EMPTY_MUSIC_MANIFEST;
    }
    try {
      candidate = JSON.parse(trimmed);
    } catch {
      return EMPTY_MUSIC_MANIFEST;
    }
  }

  const parsed = MusicManifestSchema.safeParse(candidate);
  if (!parsed.success) {
    return EMPTY_MUSIC_MANIFEST;
  }
  return parsed.data;
}

/**
 * Returns the declared decoded PCM byte size or estimates stereo Float32 @ 48 kHz AudioBuffer RAM.
 */
export function estimateLoopDecodedBytes(
  loop: Pick<MusicLoopDef, 'bpm' | 'beatsPerBar' | 'bars' | 'estimatedDecodedBytes'>,
): number {
  if (
    loop.estimatedDecodedBytes !== undefined &&
    Number.isFinite(loop.estimatedDecodedBytes) &&
    loop.estimatedDecodedBytes >= 0
  ) {
    return Math.round(loop.estimatedDecodedBytes);
  }
  const durationSec = (loop.bars * loop.beatsPerBar * 60) / loop.bpm;
  return Math.round(durationSec * DEFAULT_SAMPLE_RATE * STEREO_CHANNELS * FLOAT32_BYTES_PER_SAMPLE);
}

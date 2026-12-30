/** Generated stand-ins for the entrance sounds of the bosses: a deep fall, a hit and a dark tail. Pure data. */
import { bp, lp, n, type SectorSoundDef, z } from '../soundSetKit';

/** `body`: pitch of the fall in Hz, `skin`: middle of the noise that gives the material. */
const boss = (body: number, skin: number): SectorSoundDef => ({
  layers: [
    n('pink', 0.45, bp(skin, 1.2), { attack: 0.4, gain: 0.4 }),
    z({ freq: body, attack: 0.004, sustain: 0.12, release: 0.9, slide: -0.35, shape: 0 }, 0.45, 1),
    z({ freq: body * 1.51, attack: 0.01, sustain: 0.2, release: 0.7, shape: 2, modulation: 7 }, 0.45, 0.35),
    n('brown', 1.4, lp(skin * 0.8, 0.8), { attack: 0.004, gain: 0.7 }),
  ],
  gain: 0.8,
  pitchVar: 0,
  reverb: 0.2,
  delay: 0,
  maxPerFrame: 1,
});

export const ENTRANCE_SOUNDS: Readonly<Record<string, SectorSoundDef>> = {
  entrance_auditor: boss(58, 900),
  entrance_deck: boss(50, 1900),
  entrance_architect: boss(64, 2600),
  entrance_arbiter: boss(42, 500),
  entrance_copper: boss(47, 1300),
  entrance_amber: boss(38, 380),
  entrance_cobalt: boss(33, 700),
  entrance_regulator: boss(70, 4200),
  entrance_warden: boss(55, 3100),
  entrance_ruby: boss(78, 3600),
  entrance_coral: boss(61, 5200),
  entrance_compass: boss(74, 2900),
  entrance_gold: boss(45, 2200),
  entrance_weaver: boss(82, 1600),
  entrance_parallax: boss(52, 1100),
  entrance_cortex: boss(66, 2400),
  entrance_pale: boss(36, 4600),
};

/** Middle of the octave that holds most of each generated warning, in Hz, measured by tests/browser/soundFight.browser.test.ts. */
const BANDS: Readonly<Record<string, number>> = {
  telegraph: 635,
  telegraph_standin: 635,
  telegraph_drone: 1010,
  telegraph_enforcer: 450,
  telegraph_heretic: 1270,
  telegraph_runner: 2015,
  telegraph_understudy: 1600,
  vent_warning: 180,
  heat_warning: 400,
  heat_alarm: 635,
  power_sag: 90,
  inspector_warn: 320,
  bossArrivalKlaxon: 160,
};

/** Warnings that are too quiet by themselves to stand 3 dB above a full fight, and how much louder they play. */
const LIFT: Readonly<Record<string, number>> = {
  telegraph_standin: 1.7,
  telegraph_enforcer: 2,
  telegraph_heretic: 1.55,
  telegraph_understudy: 1.65,
  power_sag: 1.6,
};

export const warningLift = (name: string): number => LIFT[name] ?? 1;

/** The same for the recordings, measured by tests/browser/crowdedWarnings.browser.test.ts. They sit far higher. */
const RECORDED: Readonly<Record<string, number>> = {
  telegraph_standin: 2400,
  telegraph_runner: 2015,
  telegraph_drone: 3590,
  telegraph_enforcer: 2265,
  telegraph_heretic: 4525,
  telegraph_foundry_smelter: 3390,
  telegraph_ferrofluid_hound: 3390,
  telegraph_sodium_arc_drone: 3805,
  telegraph_slag_brute: 3590,
  telegraph_refractive_suppressor: 4270,
  telegraph_prism_optic_projector: 4525,
  telegraph_optic_flanker: 4795,
  telegraph_monolith_melee_warden: 4525,
  drafting_telegraph: 5080,
  warden_telegraph: 5700,
  vellum_telegraph: 5700,
  auditor_telegraph: 6040,
  weaver_telegraph: 2690,
  arbiter_telegraph: 2850,
  hound_telegraph: 3020,
};

/** Where the world makes room for a sound. Undefined for everything that is no warning. */
export function warningBand(name: string, recorded: boolean): number | undefined {
  const known = (recorded ? RECORDED[name] : undefined) ?? BANDS[name];
  return known ?? (/telegraph/i.test(name) ? (recorded ? 3600 : 635) : undefined);
}

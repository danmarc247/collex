/** The cues of the chassis trials in the Proving Bay, all from sounds the game has. */
export const TRIAL_EVENT_SOUNDS: Readonly<Record<string, string>> = {
  'trial:begin': 'equip',
  'trial:warn': 'vent_warning',
  'trial:strike': 'vent_burst',
  'trial:beat': 'cleats_clip',
  'trial:slip': 'cleats_gone',
  'trial:cleared': 'vendor_calibrate',
  'trial:retry': 'heat_shield_end',
  'trial:done': 'exitOpen',
  'trial:left': 'equip',
};

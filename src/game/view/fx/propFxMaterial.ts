/** What a destructible prop is made of, for the scuff it leaves and the debris of its break. */
export type PropFxMaterial = 'metal' | 'electronic';

export const PROP_FX_MATERIAL: Record<string, PropFxMaterial> = {
  crate: 'metal',
  table: 'metal',
  chair: 'metal',
  office_chair: 'metal',
  plywood_flat: 'metal',
  locker: 'metal',
  cart: 'metal',
  cable_spool: 'metal',
  barrel_red: 'metal',
  barrel: 'metal',
  dumpster: 'metal',
  pipe: 'metal',
  scaffold: 'metal',
  ac_unit: 'metal',
  telescreen: 'electronic',
  terminal: 'electronic',
  floodlight_stand: 'electronic',
  camera_post: 'electronic',
  vending: 'electronic',
  booth: 'electronic',
};

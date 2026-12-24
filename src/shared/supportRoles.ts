/** Enemies that help their pack, in the order in which the Zones introduce them. Spec: enemy-support-roles. */
export const SUPPORT_ROLES = ['carrier', 'turret', 'repairer', 'caller'] as const;
export type SupportRole = (typeof SUPPORT_ROLES)[number];

/**
 * What a support enemy did. `block`: its shield stopped a shot; `drop` and `raise`: the shield;
 * `mend`: a repair began; `call`: a call began; `arrive`: the called enemies stand there; `cut`: a
 * repair or a call was stopped; `aim` and `fire`: the turret.
 */
export type SupportAction = 'block' | 'drop' | 'raise' | 'mend' | 'call' | 'arrive' | 'cut' | 'aim' | 'fire';

export interface SupportRoleEvent {
  type: 'support';
  role: SupportRole;
  action: SupportAction;
  entity: number;
  x: number;
  z: number;
}

/** The two kinds of socket a Rig Frame has. */

export const SOCKET_SLOT_KINDS = ['lens', 'cue'] as const;
export type SocketSlotKind = (typeof SOCKET_SLOT_KINDS)[number];

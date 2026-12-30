/**
 * Off-shift partners: one of three operators stays on the line for a scaled replay and makes one kind of
 * call. A partner is a voice and a mark. It has no body, deals nothing, blocks nothing and earns nothing.
 *
 * Choose with the `choose_partner` command. Read `readPartnerCall`, `chosenPartner`, `partnerRank`.
 */
export {
  applyRelayPartners,
  choosePartner,
  chosenPartner,
  partnerOnDuty,
  partnerRank,
  partnerTraining,
  type RelayPartnersSave,
  RelayPartnersSchema,
  relayPartnersToSave,
} from './state';
export { partnerStep, readPartnerCall } from './step';
export { PARTNER } from './tuning';
export {
  type CastName,
  isPartnerId,
  PARTNER_CALL,
  PARTNER_IDS,
  type PartnerCall,
  type PartnerCallKind,
  type PartnerId,
} from './types';

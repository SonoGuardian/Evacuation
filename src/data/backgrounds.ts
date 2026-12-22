import type { RoleId } from './roles';

/** Where a soldier came from (TASK 11a). Flavour only: no stat effect. Text in i18n (enSoldier). */
export type BackgroundId = 'paramedic' | 'patrolOfficer' | 'veteran' | 'mechanic' | 'student' | 'courier' | 'hunter' | 'nurse';

export interface BackgroundDef {
  id: BackgroundId;
  /** Recruit generation may prefer this role for the background (no stat effect). */
  suggestsRole?: RoleId;
}

export const BACKGROUNDS: readonly BackgroundDef[] = [
  { id: 'paramedic', suggestsRole: 'medic' },
  { id: 'nurse', suggestsRole: 'medic' },
  { id: 'patrolOfficer', suggestsRole: 'assault' },
  { id: 'veteran', suggestsRole: 'assault' },
  { id: 'hunter', suggestsRole: 'marksman' },
  { id: 'mechanic' },
  { id: 'student' },
  { id: 'courier' },
];

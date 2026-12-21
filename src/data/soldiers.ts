import type { RoleId } from './roles';

/** A named soldier. Personal names and callsigns are content data, not UI strings. */
export interface SoldierDef {
  id: string;
  firstName: string;
  lastName: string;
  callsign: string;
  roleId: RoleId;
}

export const STARTING_SQUAD: readonly SoldierDef[] = [
  { id: 'hale', firstName: 'Marcus', lastName: 'Hale', callsign: 'Anvil', roleId: 'assault' },
  { id: 'ortiz', firstName: 'Daniel', lastName: 'Ortiz', callsign: 'Rook', roleId: 'assault' },
  { id: 'mercer', firstName: 'Owen', lastName: 'Mercer', callsign: 'Kestrel', roleId: 'marksman' },
  { id: 'fischer', firstName: 'Lena', lastName: 'Fischer', callsign: 'Patch', roleId: 'medic' },
];

export function findSoldier(id: string): SoldierDef | undefined {
  return STARTING_SQUAD.find((s) => s.id === id);
}

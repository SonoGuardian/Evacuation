import type { RoleId } from './roles';
import type { SoldierLook } from './units/looks';

/** A named soldier. Personal names and callsigns are content data, not UI strings. */
export interface SoldierDef {
  id: string;
  firstName: string;
  lastName: string;
  callsign: string;
  roleId: RoleId;
  /** How they look (TASK 10d). The starting four are hand-picked so they read apart at a glance. */
  look: SoldierLook;
}

export const STARTING_SQUAD: readonly SoldierDef[] = [
  { id: 'hale', firstName: 'Marcus', lastName: 'Hale', callsign: 'Anvil', roleId: 'assault', look: { body: 0, skin: 1, hair: 0, hairStyle: 0, headgear: 'helmet', uniform: 0, accent: 0 } },
  { id: 'ortiz', firstName: 'Daniel', lastName: 'Ortiz', callsign: 'Rook', roleId: 'assault', look: { body: 0, skin: 4, hair: 0, hairStyle: 1, headgear: 'cap', uniform: 3, accent: 3 } },
  { id: 'mercer', firstName: 'Owen', lastName: 'Mercer', callsign: 'Kestrel', roleId: 'marksman', look: { body: 0, skin: 0, hair: 3, hairStyle: 2, headgear: 'bandana', uniform: 2, accent: 1 } },
  { id: 'fischer', firstName: 'Lena', lastName: 'Fischer', callsign: 'Patch', roleId: 'medic', look: { body: 0, skin: 2, hair: 5, hairStyle: 3, headgear: 'beanie', uniform: 1, accent: 2 } },
];

export function findSoldier(id: string): SoldierDef | undefined {
  return STARTING_SQUAD.find((s) => s.id === id);
}

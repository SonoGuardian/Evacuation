import type { DeployMove, MissionSetupDefaults } from './deploy';
import type { Settlement } from '../base/types';
import type { AttributeId, Attributes } from '../../data/attributes';
import type { BackgroundId } from '../../data/backgrounds';
import type { GearId, ItemId, ItemSlot } from '../../data/items';
import type { TraitId } from '../../data/traits';
import type { ServiceRecord } from './record';
import type { FireMode } from '../../data/fireModes';
import type { XpAward } from './xp';
import type { PublicReport } from '../report';
import type { SoldierLook } from '../../data/units/looks';
import type { RoleId } from '../../data/roles';
import type { RunNodeKind, RewardKind } from '../../data/run';
import type { Resources } from '../../data/resources';
import type { ObjectiveType } from '../../data/objectives';

/** A soldier between missions. Plain JSON data. */
export interface SoldierState {
  id: number;
  name: string;
  callsign: string;
  /** The callsign the soldier came with (TASK 12d, for Reset). Absent = never renamed. */
  defaultCallsign?: string;
  role: RoleId;
  hp: number;
  maxHp: number;
  /** spare = whole magazines. */
  ammo: { loaded: number; spare: number };
  kills: number;
  missions: number;
  /** Appearance (TASK 10d). Older saves get it derived on load (migrateRun). */
  look: SoldierLook;
  /** TASK 11: 1..10 each, 5 = no change. */
  attributes: Attributes;
  rank: number;
  xp: number;
  traits: TraitId[];
  equipment: Equipment;
  record: ServiceRecord;
  background: BackgroundId;
  /** Personal fire mode at mission start (TASK 11e); absent = the game default. */
  fireMode?: FireMode;
}

/** What a soldier carries (TASK 11c). `utility` always has RANKS' max utility slots, null = empty. */
export interface Equipment {
  weapon: ItemId;
  armor: ItemId | null;
  utility: (ItemId | null)[];
}

export interface Reward {
  kind: RewardKind;
  /** `item` rewards: which piece of gear. */
  itemId?: GearId;
  amount: number;
}

/** What a mission node will be when entered. */
export interface MissionSpec {
  template: 'block' | 'district' | 'final';
  objective: ObjectiveType;
  /** Total zombies placed at start (shown as a band). */
  zombieBand: [number, number];
  /** Runners among them. */
  runners: number;
  seed: number;
}

export interface RunNode {
  id: string;
  kind: RunNodeKind;
  tier: number;
  /** 1..4 skulls shown on the map (mission/final only). */
  risk: number;
  mission: MissionSpec | null;
  reward: Reward | null;
}

/** Outcome of one mission, extracted from the world (src/sim/run/result.ts). */
export interface MissionResult {
  outcome: 'success' | 'failed';
  durationSeconds: number;
  stats: { shots: number; hits: number; kills: number; damageTaken: number; roundsSpent: number };
  survivors: { id: number; hp: number; ammo: { loaded: number; spare: number }; kills: number }[];
  itemRecovered: boolean;
  /** Field medkits left after the mission (6f); null = the mission did not track them. */
  medkitsLeft: number | null;
  /** Mission stash (TASK 8c): loot not taken into magazines. Added to the reserve on success only. */
  stash?: Partial<Resources>;
  /** Items found in containers this mission (magazines taken by searchers included), TASK 8h. */
  foundItems?: number;
  /** Gear found this mission (TASK 11c). Added to the armory on success only. */
  gear?: GearId[];
  /** Detailed report (TASK 7b). Not kept in the saved run state (see reducer). */
  report?: PublicReport;
  /** Carry weight numbers (13f), shelter runs only. */
  load?: MissionLoad;
}

/** Per-mission carry weight numbers for the run log (13f). Shares are 0..1 of the mission time. */
export interface MissionLoad {
  haulPeakKg: number;
  lootRefusedKg: number;
  encumbrance: { light: number; normal: number; heavy: number; overloaded: number };
}

export type RunLogEntry =
  | {
      type: 'node';
      layer: number;
      nodeId: string;
      kind: RunNodeKind;
      tier: number;
      objective: ObjectiveType | null;
      reward: Reward | null;
      chosenAmong: number;
    }
  | {
      type: 'mission';
      nodeId: string;
      outcome: 'success' | 'failed';
      durationSeconds: number;
      shots: number;
      hits: number;
      kills: number;
      damageTaken: number;
      roundsSpent: number;
      silent: boolean;
      casualties: number;
      ammoPctAtStart: number;
      ammoPctAtEnd: number;
      hpPctAtStart: number;
      hpPctAtEnd: number;
      /** Supplies found in containers and brought home (0 on failure), TASK 8h. Missing in older saves. */
      found?: number;
      /** Supplies paid as the node's reward (ammo / medkits). */
      paid?: number;
      /** Carry weight numbers (13f), shelter runs only. */
      haulPeakKg?: number;
      lootRefusedKg?: number;
      encumbrance?: MissionLoad['encumbrance'];
    }
  /** Shelter runs (13f): what the expedition took, what a mission banked, a retreat, the settlement. */
  | { type: 'provisioning'; squad: number; resources: Partial<Resources>; items: number; rations: number; loadPct: number }
  | { type: 'banking'; nodeId: string; banked: Partial<Resources>; overflow: Partial<Resources> }
  | { type: 'retreat'; layer: number }
  | { type: 'settlement'; outcome: 'won' | 'retreated' | 'lost'; returned: Partial<Resources>; lost: Partial<Resources>; overflow: Partial<Resources>; epEarned: number }
  | { type: 'camp'; rest: boolean; medkitsUsed: number }
  | { type: 'equip'; soldierId: number; itemId: ItemId; slot: ItemSlot; on: boolean }
  | { type: 'gear'; itemId: GearId; from: 'mission' | 'cache' | 'camp' }
  | { type: 'xp'; soldierId: number; gained: number; rankFrom: number; rankTo: number }
  | { type: 'cache'; picked: RewardKind }
  /** A callsign changed (TASK 12d). Names are not logged, only that it happened. */
  | { type: 'rename' }
  | { type: 'end'; outcome: 'won' | 'lost' | 'abandoned' | 'retreated'; missionsCleared: number; fallenCount: number; seed: string };

export type RunPhase = 'map' | 'briefing' | 'mission' | 'result' | 'camp' | 'cache' | 'won' | 'lost';

export interface RunState {
  version: 4;
  seed: string;
  /** Living soldiers only. */
  roster: SoldierState[];
  fallen: { soldier: SoldierState; nodeId: string }[];
  /** Run resources by id (src/data/resources.ts): magazines per weapon class, medkits... */
  /**
   * The squad pack (TASK 13a): medkits and magazines not on a soldier, and spare items. Replaces the
   * TASK 6 reserve and the TASK 11 run armory.
   */
  pack: Pack;
  /** What was taken from the base at StartExpedition (TASK 13e); absent for runs without a base. */
  provisioned?: Provisioned;
  /** Settlement done (TASK 13a/13f): the base already got what this run returns. */
  settled?: boolean;
  /** Materials banked to the base over this run's missions (13f), for the debrief. */
  banked?: Partial<Resources>;
  /** What the base got from this run (13f), set by settlement. */
  settlement?: Settlement;
  /** The player went home from the run map (13f). */
  retreated?: boolean;
  /** Banked materials of the last successful mission, waiting for BankMissionLoot (13f). */
  toBank?: Partial<Resources>;
  map: RunNode[][];
  /** nodeId = chosen node of the current layer (null while choosing). */
  position: { layer: number; nodeId: string | null };
  phase: RunPhase;
  log: RunLogEntry[];
  /** Last mission's result and earned reward, for the result screen (null otherwise). */
  lastResult: { result: MissionResult; reward: Reward | null; silent: boolean; fallen: number[]; xp?: XpAward[] } | null;
  /** Camp: rest already taken at this camp; medkits used here (for the log). */
  camp: { rested: boolean; medkitsUsed: number; item?: GearId | null } | null;
  /** Roster snapshot taken at StartMission (for the log's start percentages and resume). */
  missionStart: { ammoPct: number; hpPct: number } | null;
  /** Squad name and colour (TASK 12e). Absent in older saves: defaults apply (squadIdentity). */
  squad?: SquadIdentity;
  /** Formation and gait for the next mission, set by Deploy (15b). */
  missionSetup?: MissionSetupDefaults;
}

export interface Pack {
  resources: Resources;
  items: ItemId[];
}

/** What a run took from the base (13e): squad pack plus each soldier's kit, for the debrief. */
export interface Provisioned {
  /** Everything taken from the stock: pack plus soldiers' spare magazines. */
  resources: Resources;
  items: ItemId[];
  /** Rations paid as upkeep (13e). */
  rations: number;
  /** Shelter module effects for this run, fixed at the start (13d). */
  effects?: { reinforcementDelaySec: number; firstGroupSmaller: number; campHealBonus: number };
}

export interface SquadIdentity {
  name: string;
  colorId: string;
}

export type RunAction =
  | { type: 'StartRun'; seed: string; callsigns?: Readonly<Record<string, string>>; squad?: Partial<SquadIdentity> }
  | { type: 'SetSquadIdentity'; name?: string; colorId?: string }
  | { type: 'RenameSoldier'; soldierId: number; callsign: string }
  | { type: 'ChooseNode'; nodeId: string }
  | { type: 'Back' }
  | { type: 'StartMission' }
  | { type: 'CompleteMission'; result: MissionResult }
  | { type: 'CampRest' }
  | { type: 'CampHeal'; soldierId: number }
  | { type: 'CachePick'; option: RewardKind }
  | { type: 'Continue' }
  | { type: 'Abandon' }
  | { type: 'Equip'; soldierId: number; slot: ItemSlot; index?: number; itemId: ItemId }
  | { type: 'Unequip'; soldierId: number; slot: ItemSlot; index?: number }
  | { type: 'SetFireMode'; soldierId: number; mode: FireMode }
  /** Briefing/map (13e): move spare magazines between a soldier and the pack (delta > 0 = to the soldier). */
  | { type: 'ShiftMags'; soldierId: number; delta: number }
  /** Briefing (15b): commit the draft and start the mission in one reducer call. */
  | { type: 'Deploy'; moves: DeployMove[]; setup?: MissionSetupDefaults }
  /** Run map (13f): go home now. Everything carried returns to the shelter, no EP. */
  | { type: 'Retreat' }
  | { type: 'DevAddMedkits' }
  | { type: 'DevAddAmmo' }
  | { type: 'DevSkipToFinal' }
  | { type: 'DevWinRun' }
  | { type: 'DevAddXp'; soldierId: number; amount: number }
  | { type: 'DevPromote'; soldierId: number }
  | { type: 'DevGiveItem'; itemId: GearId }
  | { type: 'DevSetAttribute'; soldierId: number; attribute: AttributeId; value: number };

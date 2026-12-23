/**
 * Controls reference (TASK 7e/7g): one list feeds the How to play tabs, the in-mission help and
 * the "?" shortcut overlay, so they cannot drift. Text per id lives in src/i18n/enHelp.ts.
 */
export type HelpTab = 'basics' | 'combat' | 'stealth' | 'exploring' | 'formations' | 'run' | 'shelter';

export const HELP_TABS: readonly HelpTab[] = ['basics', 'combat', 'stealth', 'exploring', 'formations', 'run', 'shelter'];

export interface ControlDef {
  id:
    | 'select'
    | 'boxSelect'
    | 'selectAll'
    | 'move'
    | 'pan'
    | 'zoom'
    | 'pause'
    | 'speed'
    | 'clear'
    | 'focusFire'
    | 'fireMode'
    | 'hold'
    | 'heal'
    | 'sneak'
    | 'formation'
    | 'cancelOrder'
    | 'centerSoldier'
    | 'eventLog'
    | 'shortcuts'
    | 'search'
    | 'minimap'
    | 'inspect'
    | 'legend'
    | 'sheet';
  tab: HelpTab;
  /** Shown in the "?" overlay (has a keyboard shortcut). */
  hotkey: boolean;
}

export const CONTROLS: readonly ControlDef[] = [
  { id: 'select', tab: 'basics', hotkey: true },
  { id: 'boxSelect', tab: 'basics', hotkey: false },
  { id: 'selectAll', tab: 'basics', hotkey: true },
  { id: 'move', tab: 'basics', hotkey: false },
  { id: 'pan', tab: 'basics', hotkey: true },
  { id: 'zoom', tab: 'basics', hotkey: false },
  { id: 'pause', tab: 'basics', hotkey: true },
  { id: 'speed', tab: 'basics', hotkey: true },
  { id: 'clear', tab: 'basics', hotkey: true },
  { id: 'cancelOrder', tab: 'basics', hotkey: false },
  { id: 'centerSoldier', tab: 'basics', hotkey: false },
  { id: 'eventLog', tab: 'basics', hotkey: false },
  { id: 'focusFire', tab: 'combat', hotkey: false },
  { id: 'fireMode', tab: 'combat', hotkey: true },
  { id: 'hold', tab: 'combat', hotkey: true },
  { id: 'heal', tab: 'combat', hotkey: true },
  { id: 'sneak', tab: 'stealth', hotkey: true },
  { id: 'formation', tab: 'formations', hotkey: true },
  { id: 'search', tab: 'exploring', hotkey: true },
  { id: 'minimap', tab: 'exploring', hotkey: false },
  { id: 'inspect', tab: 'exploring', hotkey: true },
  { id: 'sheet', tab: 'basics', hotkey: true },
  { id: 'legend', tab: 'exploring', hotkey: false },
  { id: 'shortcuts', tab: 'basics', hotkey: true },
];

/** Debug tools. Set `enabled` to false to hide the dev menu in a release build. */
export const DEV_TOOLS = {
  enabled: true,
  /** "Spawn near squad" puts the zombie this many tiles east of the squad's first living soldier. */
  nearSquadOffset: 7,
  /** "Set load" buttons in shelter missions (TASK 13h): one per encumbrance band. */
  loadFractions: [0.5, 0.8, 0.95, 1.1],
} as const;

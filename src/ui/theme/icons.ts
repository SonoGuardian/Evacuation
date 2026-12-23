/**
 * Inline SVG icons drawn from simple shapes (no external assets). 24x24 grid, stroke = currentColor,
 * so an icon always takes the text colour next to it. Use `icon(name)` to get an element.
 */
const P = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const F = 'fill="currentColor"';

const PATHS = {
  pause: `<rect x="6" y="5" width="4" height="14" ${F}/><rect x="14" y="5" width="4" height="14" ${F}/>`,
  play: `<path d="M7 5l12 7-12 7z" ${F}/>`,
  speed: `<path d="M4 6l7 6-7 6zM12 6l7 6-7 6z" ${F}/>`,
  hold: `<rect x="5" y="5" width="14" height="14" rx="2" ${P}/><path d="M9 9v6M15 9v6" ${P}/>`,
  sneak: `<path d="M4 18c3 0 4-3 6-3s3 3 6 3 4-2 4-2" ${P}/><circle cx="8" cy="9" r="2" ${F}/><circle cx="15" cy="7" r="2" ${F}/>`,
  walk: `<circle cx="12" cy="5" r="2" ${F}/><path d="M12 8v6l-3 6M12 14l3 6M8 11h8" ${P}/>`,
  formationFree: `<circle cx="6" cy="8" r="2" ${F}/><circle cx="16" cy="6" r="2" ${F}/><circle cx="10" cy="16" r="2" ${F}/><circle cx="18" cy="17" r="2" ${F}/>`,
  formationColumn: `<circle cx="12" cy="4" r="2" ${F}/><circle cx="12" cy="10" r="2" ${F}/><circle cx="12" cy="16" r="2" ${F}/><circle cx="12" cy="22" r="1.6" ${F}/>`,
  formationLine: `<circle cx="3.5" cy="12" r="2" ${F}/><circle cx="9.2" cy="12" r="2" ${F}/><circle cx="14.8" cy="12" r="2" ${F}/><circle cx="20.5" cy="12" r="2" ${F}/>`,
  formationWedge: `<circle cx="12" cy="6" r="2" ${F}/><circle cx="7" cy="12" r="2" ${F}/><circle cx="17" cy="12" r="2" ${F}/><circle cx="3" cy="18" r="2" ${F}/><circle cx="21" cy="18" r="2" ${F}/>`,
  fireFree: `<circle cx="12" cy="12" r="8" ${F}/>`,
  fireReturn: `<circle cx="12" cy="12" r="8" ${P}/><path d="M12 4a8 8 0 0 1 0 16z" ${F}/>`,
  fireHold: `<circle cx="12" cy="12" r="8" ${P}/>`,
  medkit: `<rect x="3" y="6" width="18" height="14" rx="2" ${P}/><path d="M9 6V4h6v2M12 10v6M9 13h6" ${P}/>`,
  ammo: `<path d="M8 3h8l-1 18H9z" ${P}/><path d="M9 8h6M9 12h6" ${P}/>`,
  skull: `<path d="M12 3a7 7 0 0 0-7 7c0 3 1.5 4.5 3 5.5V19h8v-3.5c1.5-1 3-2.5 3-5.5a7 7 0 0 0-7-7z" ${P}/><circle cx="9.5" cy="11" r="1.5" ${F}/><circle cx="14.5" cy="11" r="1.5" ${F}/>`,
  flag: `<path d="M6 21V4M6 4h11l-2 4 2 4H6" ${P}/>`,
  case: `<rect x="3" y="8" width="18" height="12" rx="2" ${P}/><path d="M9 8V5h6v3M3 13h18" ${P}/>`,
  camp: `<path d="M3 20L12 5l9 15z" ${P}/><path d="M9.5 20l2.5-5 2.5 5" ${P}/>`,
  cache: `<rect x="4" y="9" width="16" height="11" ${P}/><path d="M3 9l2-4h14l2 4M10 13h4" ${P}/>`,
  soldier: `<circle cx="12" cy="7" r="4" ${P}/><path d="M4 21c0-4 4-7 8-7s8 3 8 7" ${P}/>`,
  kia: `<path d="M6 6l12 12M18 6L6 18" ${P}/>`,
  clock: `<circle cx="12" cy="12" r="9" ${P}/><path d="M12 7v5l3 2" ${P}/>`,
  target: `<circle cx="12" cy="12" r="8" ${P}/><circle cx="12" cy="12" r="3" ${P}/><path d="M12 1v4M12 19v4M1 12h4M19 12h4" ${P}/>`,
  copy: `<rect x="8" y="8" width="12" height="12" rx="2" ${P}/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" ${P}/>`,
  settings: `<circle cx="12" cy="12" r="3" ${P}/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" ${P}/>`,
  help: `<circle cx="12" cy="12" r="9" ${P}/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7" ${P}/><circle cx="12" cy="17" r="1.2" ${F}/>`,
  back: `<path d="M15 5l-7 7 7 7" ${P}/>`,
  close: `<path d="M6 6l12 12M18 6L6 18" ${P}/>`,
  check: `<path d="M5 12l5 5 9-10" ${P}/>`,
  warning: `<path d="M12 3l10 18H2z" ${P}/><path d="M12 10v4" ${P}/><circle cx="12" cy="17.5" r="1.2" ${F}/>`,
  heart: `<path d="M12 20s-8-5-8-11a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z" ${P}/>`,
  reload: `<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" ${P}/>`,
  noise: `<path d="M4 10v4h4l5 4V6L8 10zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12" ${P}/>`,
  zombie: `<circle cx="12" cy="7" r="4" ${P}/><path d="M5 21l3-7h8l3 7M8 14l-4-2" ${P}/>`,
  lock: `<rect x="5" y="11" width="14" height="10" rx="2" ${P}/><path d="M8 11V8a4 4 0 0 1 8 0v3" ${P}/>`,
  info: `<circle cx="12" cy="12" r="9" ${P}/><path d="M12 11v6M12 7.5v.5" ${P}/>`,
  scrap: `<path d="M4 17l5-9 4 5 3-4 4 8z" ${P}/><path d="M4 20h16" ${P}/>`,
  parts: `<circle cx="12" cy="12" r="3" ${P}/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" ${P}/>`,
  rations: `<rect x="5" y="8" width="14" height="12" rx="2" ${P}/><path d="M5 12h14M9 4h6v4H9z" ${P}/>`,
  intel: `<path d="M6 3h9l3 3v15H6z" ${P}/><path d="M9 10h6M9 14h6M9 18h4" ${P}/>`,
  weight: `<path d="M9 7a3 3 0 1 1 6 0" ${P}/><path d="M6 9h12l2 11H4z" ${P}/>`,
  shelter: `<path d="M3 11l9-7 9 7" ${P}/><path d="M5 10v10h14V10M10 20v-5h4v5" ${P}/>`,
  hammer: `<path d="M14 4l6 6-3 3-6-6z" ${P}/><path d="M12 8L4 16l3 3 8-8" ${P}/>`,
  slot: `<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3 2" ${P}/><path d="M12 9v6M9 12h6" ${P}/>`,
  ep: `<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z" ${P}/>`,
  pencil: `<path d="M4 20l4-1 11-11-3-3L5 16l-1 4z" ${P}/><path d="M14 6l3 3" ${P}/>`,
  chevron: `<path d="M9 5l7 7-7 7" ${P}/>`,
  more: `<circle cx="5" cy="12" r="2" ${F}/><circle cx="12" cy="12" r="2" ${F}/><circle cx="19" cy="12" r="2" ${F}/>`,
  map: `<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z" ${P}/><path d="M9 3v15M15 6v15" ${P}/>`,
  search: `<circle cx="10.5" cy="10.5" r="6" ${P}/><path d="M15 15l6 6" ${P}/>`,
  door: `<path d="M5 21V3h11v18M3 21h18M13 12h.01" ${P}/>`,
  legend: `<rect x="3" y="4" width="5" height="5" rx="1" ${P}/><rect x="3" y="15" width="5" height="5" rx="1" ${P}/><path d="M11 6.5h10M11 17.5h10" ${P}/>`,
  building: `<path d="M4 21V5l8-3 8 3v16M3 21h18M9 9h1M14 9h1M9 13h1M14 13h1M10 21v-4h4v4" ${P}/>`,
} as const;

export type IconName = keyof typeof PATHS;
export const ICON_NAMES = Object.keys(PATHS) as IconName[];

/** SVG markup for an icon (decorative: aria-hidden; give the parent an accessible name). */
export function iconSvg(name: IconName, className = 'icon'): string {
  return `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${PATHS[name]}</svg>`;
}

/** The icon as an element. */
export function icon(name: IconName, className = 'icon'): SVGElement {
  const t = document.createElement('template');
  t.innerHTML = iconSvg(name, className);
  return t.content.firstElementChild as SVGElement;
}

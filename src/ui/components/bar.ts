export type BarKind = 'hp' | 'ammo';

/**
 * HP / ammo bar with the number next to it (never colour-only). Low values add a text marker class
 * and a pattern so the state survives greyscale.
 */
export function bar(kind: BarKind, value: number, max: number, label?: string, lowAt = 0.3): HTMLElement {
  const wrap = document.createElement('div');
  const pct = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  wrap.className = `ui-bar ui-bar--${kind}${pct <= lowAt ? ' ui-bar--low' : ''}`;
  wrap.setAttribute('role', 'meter');
  wrap.setAttribute('aria-valuemin', '0');
  wrap.setAttribute('aria-valuemax', String(max));
  wrap.setAttribute('aria-valuenow', String(value));
  const track = document.createElement('div');
  track.className = 'ui-bar__track';
  const fill = document.createElement('div');
  fill.className = 'ui-bar__fill';
  fill.style.width = `${pct * 100}%`;
  track.append(fill);
  const num = document.createElement('span');
  num.className = 'ui-bar__num num';
  num.textContent = label ?? `${Math.round(value)}/${Math.round(max)}`;
  wrap.append(track, num);
  return wrap;
}

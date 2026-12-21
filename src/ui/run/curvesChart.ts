import { t } from '../../i18n/en';
import type { CurvePoint } from '../viewmodels/runVM';

const W = 320;
const H = 110;

/** Squad HP % (solid) and ammo % (dashed) at the start of each mission; last point = after the last one. */
export function curvesChart(points: readonly CurvePoint[]): HTMLElement {
  const E = t.run.endUi;
  const fig = el('figure', 'run-curves');
  const n = Math.max(1, points.length - 1);
  const x = (i: number) => 24 + (i / n) * (W - 34);
  const y = (v: number) => 8 + (1 - Math.max(0, Math.min(1, v))) * (H - 28);
  const line = (key: 'hp' | 'ammo') => points.map((p) => `${x(p.index).toFixed(1)},${y(p[key]).toFixed(1)}`).join(' ');
  const dots = (key: 'hp' | 'ammo', shape: 'circle' | 'rect') =>
    points
      .map((p) =>
        shape === 'circle'
          ? `<circle cx="${x(p.index)}" cy="${y(p[key])}" r="3"/>`
          : `<rect x="${x(p.index) - 3}" y="${y(p[key]) - 3}" width="6" height="6"/>`,
      )
      .join('');
  const labels = points.map((p) => `<text x="${x(p.index)}" y="${H - 4}" text-anchor="middle">${p.index + 1}</text>`).join('');
  fig.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${E.curves}">
    <line class="run-curves__grid" x1="24" x2="${W - 10}" y1="${y(1)}" y2="${y(1)}"/>
    <line class="run-curves__grid" x1="24" x2="${W - 10}" y1="${y(0.5)}" y2="${y(0.5)}"/>
    <line class="run-curves__grid" x1="24" x2="${W - 10}" y1="${y(0)}" y2="${y(0)}"/>
    <text class="run-curves__axis" x="0" y="${y(1) + 4}">100%</text><text class="run-curves__axis" x="4" y="${y(0.5) + 4}">50%</text><text class="run-curves__axis" x="10" y="${y(0) + 4}">0%</text>
    <polyline class="run-curves__hp" points="${line('hp')}"/><g class="run-curves__hp-dots">${dots('hp', 'circle')}</g>
    <polyline class="run-curves__ammo" points="${line('ammo')}"/><g class="run-curves__ammo-dots">${dots('ammo', 'rect')}</g>
    <g class="run-curves__axis">${labels}</g></svg>
    <figcaption class="me-tl-legend"><span><i class="me-key run-key--hp"></i>${E.curveHp}</span><span><i class="me-key run-key--ammo"></i>${E.curveAmmo}</span></figcaption>`;
  return fig;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  n.className = className;
  return n;
}

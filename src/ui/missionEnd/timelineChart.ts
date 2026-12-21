import { t } from '../../i18n/en';
import { formatTime } from '../format/time';
import { iconSvg } from '../theme/icons';
import type { TimelineVM } from '../viewmodels/timelineVM';

const W = 600;
const H = 150;
const TOP = 26; // marker row
const BOTTOM = 18; // axis labels
const NS = 'http://www.w3.org/2000/svg';

/**
 * Mission timeline as SVG (no libraries): area = zombies alive, thin bars = shots per second,
 * icon markers on top. Tapping or focusing a marker shows its text in the caption under the chart.
 */
export function timelineChart(vm: TimelineVM, highlight: boolean): HTMLElement {
  const wrap = document.createElement('figure');
  wrap.className = 'me-timeline';
  const x = (sec: number) => (sec / vm.duration) * W;
  const plotH = H - TOP - BOTTOM;
  const yZ = (n: number) => TOP + plotH - (n / vm.zombiesMax) * plotH;
  const parts: string[] = [];

  for (let m = 0; m <= vm.duration; m += vm.duration > 300 ? 120 : 60) {
    parts.push(`<line class="me-tl-grid" x1="${x(m)}" x2="${x(m)}" y1="${TOP}" y2="${TOP + plotH}"/>`);
    parts.push(`<text class="me-tl-axis" x="${Math.min(W - 16, x(m) + 2)}" y="${H - 4}">${formatTime(m)}</text>`);
  }
  if (vm.zombies.length > 1) {
    const pts = vm.zombies.map(([tt, n]) => `${x(tt).toFixed(1)},${yZ(n).toFixed(1)}`);
    parts.push(`<polygon class="me-tl-area" points="${x(0)},${TOP + plotH} ${pts.join(' ')} ${x(vm.zombies.at(-1)![0])},${TOP + plotH}"/>`);
    parts.push(`<polyline class="me-tl-line" points="${pts.join(' ')}"/>`);
  }
  const barH = plotH * 0.4;
  for (const [tt, n] of vm.shots) {
    const h = Math.max(2, (n / vm.shotsMax) * barH);
    parts.push(`<rect class="me-tl-shot" x="${(x(tt) - 1.5).toFixed(1)}" y="${(TOP + plotH - h).toFixed(1)}" width="2" height="${h.toFixed(1)}"/>`);
  }
  if (highlight) {
    for (const at of [vm.firstCasualty, vm.ammoOut]) {
      if (at !== null) parts.push(`<line class="me-tl-danger" x1="${x(at)}" x2="${x(at)}" y1="${TOP}" y2="${TOP + plotH}"/>`);
    }
  }
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', t.report.timeline.title);
  svg.innerHTML = parts.join('');

  const caption = document.createElement('figcaption');
  caption.className = 'me-tl-caption';
  caption.setAttribute('aria-live', 'polite');
  caption.textContent = vm.markers.length ? vm.markers[0].text : t.report.timeline.empty;

  // Markers: spread overlapping ones so each stays tappable. The step buttons below are the
  // full-size (44 px) way to walk through them.
  const picks: (() => void)[] = [];
  let current = 0;
  let lastX = -99;
  let row = 0;
  for (const mk of vm.markers) {
    const mx = Math.max(10, Math.min(W - 10, x(mk.t)));
    row = mx - lastX < 18 ? (row + 1) % 2 : 0;
    lastX = mx;
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', `me-tl-marker me-tl-marker--${mk.tone}`);
    g.setAttribute('tabindex', '0');
    g.setAttribute('role', 'button');
    g.setAttribute('aria-label', mk.text);
    const y = 2 + row * 11;
    g.innerHTML = `<rect x="${mx - 11}" y="${y - 2}" width="22" height="22" fill="transparent"/>${iconSvg(mk.icon, 'me-tl-icon').replace('<svg ', `<svg x="${mx - 7}" y="${y}" width="14" height="14" `)}<title>${mk.text}</title>`;
    const index = picks.length;
    const pick = () => {
      current = index;
      caption.textContent = mk.text;
      svg.querySelectorAll('.is-active').forEach((n) => n.classList.remove('is-active'));
      g.classList.add('is-active');
    };
    g.addEventListener('click', pick);
    g.addEventListener('focus', pick);
    g.addEventListener('pointerenter', pick);
    picks.push(pick);
    svg.append(g);
  }
  const step = document.createElement('div');
  step.className = 'me-tl-step';
  for (const [label, d, glyph] of [[t.report.timeline.prev, -1, '‹'], [t.report.timeline.next, 1, '›']] as const) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ui-btn ui-btn--ghost me-tl-step__btn';
    b.textContent = glyph;
    b.setAttribute('aria-label', label);
    b.addEventListener('click', () => picks.length && picks[(current + d + picks.length) % picks.length]());
    step.append(b);
  }
  step.prepend(caption);

  const legend = document.createElement('div');
  legend.className = 'me-tl-legend';
  legend.innerHTML = `<span><i class="me-key me-key--area"></i>${t.report.timeline.zombiesAlive}</span><span><i class="me-key me-key--shot"></i>${t.report.timeline.shots}</span>`;
  wrap.append(svg, ...(picks.length > 1 ? [step] : [caption]), legend);
  return wrap;
}

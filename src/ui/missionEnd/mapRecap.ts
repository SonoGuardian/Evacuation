import { TILE } from '../../sim/map';
import { t } from '../../i18n/en';
import { openSheet } from '../components/sheet';
import { icon } from '../theme/icons';
import type { MissionEndInput } from '../viewmodels/missionInput';

/** One dash pattern per soldier so paths differ without colour. */
const DASHES: number[][] = [[], [6, 4], [2, 3], [8, 3, 2, 3], [1, 6], [10, 6]];
const ROLE_COLORS: Record<string, string> = { assault: '#a8b874', marksman: '#8fb0c8', medic: '#d1937e' };
const TILE_COLORS: Record<number, string> = { [TILE.Floor]: '#1b1f23', [TILE.Wall]: '#3c4248', [TILE.Door]: '#5a4a2a', [TILE.Cover]: '#2c3237', [TILE.Window]: '#4a5862' };

/**
 * Top-down recap: map tiles, shot density (where the squad stood when shots were fired), soldier
 * paths, deaths and the objective. Tap to enlarge in a sheet.
 */
export function mapRecap(input: MissionEndInput): HTMLElement {
  const wrap = document.createElement('figure');
  wrap.className = 'me-map';
  if (!input.map) return wrap;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'me-map__btn';
  button.setAttribute('aria-label', t.report.map.enlarge);
  button.append(draw(input, 8));
  button.addEventListener('click', () => {
    const big = document.createElement('div');
    big.className = 'me-map me-map--big';
    big.append(draw(input, 18), legend());
    openSheet(t.report.map.title, big);
  });
  wrap.append(button, legend());
  return wrap;
}

function legend(): HTMLElement {
  const L = t.report.map.legend;
  const d = document.createElement('div');
  d.className = 'me-map__legend';
  const item = (name: Parameters<typeof icon>[0], text: string) => {
    const s = document.createElement('span');
    s.append(icon(name), document.createTextNode(text));
    return s;
  };
  d.append(item('soldier', L.path), item('kia', L.death), item('flag', L.zone), item('case', L.item), item('noise', L.shots));
  return d;
}

function draw(input: MissionEndInput, cell: number): HTMLCanvasElement {
  const map = input.map!;
  const c = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = map.width * cell * dpr;
  c.height = map.height * cell * dpr;
  c.style.aspectRatio = `${map.width} / ${map.height}`;
  const g = c.getContext('2d');
  if (!g) return c;
  g.scale(dpr, dpr);
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      g.fillStyle = TILE_COLORS[map.tiles[y * map.width + x]] ?? '#1b1f23';
      g.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  const r = input.report;
  // Shot density: positions of living soldiers in seconds with shots.
  const shotsAt = new Map(r.history.map((h) => [h.t, h.shots]));
  g.fillStyle = 'rgba(208, 154, 72, 0.07)';
  for (const p of r.trace) {
    const n = shotsAt.get(p.t) ?? 0;
    if (n > 0) {
      g.beginPath();
      g.arc(p.x * cell, p.y * cell, cell * (0.8 + Math.min(2, n * 0.3)), 0, Math.PI * 2);
      g.fill();
    }
  }
  if (map.zone) {
    g.setLineDash([cell / 2, cell / 3]);
    g.strokeStyle = '#d8dfb0';
    g.lineWidth = Math.max(1, cell / 6);
    g.beginPath();
    g.arc((map.zone.x + 0.5) * cell, (map.zone.y + 0.5) * cell, Math.max(1, map.zoneRadius) * cell, 0, Math.PI * 2);
    g.stroke();
  }
  for (const it of map.items) {
    g.setLineDash([]);
    g.strokeStyle = '#d8dfb0';
    g.strokeRect((it.x + 0.2) * cell, (it.y + 0.2) * cell, cell * 0.6, cell * 0.6);
  }
  input.soldiers.forEach((s, i) => {
    const pts = r.trace.filter((p) => p.id === s.id);
    if (pts.length === 0) return;
    g.setLineDash(DASHES[i % DASHES.length].map((d) => (d * cell) / 8));
    g.strokeStyle = ROLE_COLORS[s.role] ?? '#c9ccc4';
    g.lineWidth = Math.max(1.5, cell / 5);
    g.beginPath();
    pts.forEach((p, j) => (j === 0 ? g.moveTo(p.x * cell, p.y * cell) : g.lineTo(p.x * cell, p.y * cell)));
    g.stroke();
    if (!s.alive) {
      const end = pts[pts.length - 1];
      g.setLineDash([]);
      g.strokeStyle = '#e8b0a6';
      g.lineWidth = Math.max(2, cell / 4);
      const k = cell * 0.7;
      g.beginPath();
      g.moveTo(end.x * cell - k, end.y * cell - k);
      g.lineTo(end.x * cell + k, end.y * cell + k);
      g.moveTo(end.x * cell + k, end.y * cell - k);
      g.lineTo(end.x * cell - k, end.y * cell + k);
      g.stroke();
    }
  });
  return c;
}

import { GROUND_COLORS } from '../../render/art/draw/ground';
import { FOG } from '../../data/visuals';
import { cssColor } from '../dom';

/** Preview size in CSS px (three panels side by side). */
const W = 300;
const H = 84;

/**
 * Live preview of the squad colour (TASK 12e): a selected soldier marker on asphalt, grass and
 * remembered fog, the backgrounds the ring must read against.
 */
export function paintSquadPreview(canvas: HTMLCanvasElement, color: number, labels: readonly string[]): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  const c = canvas.getContext('2d');
  if (!c) return;
  c.scale(dpr, dpr);
  const grounds = [GROUND_COLORS.road, GROUND_COLORS.grass, FOG.color];
  const w = W / grounds.length;
  grounds.forEach((g, i) => {
    const x0 = i * w;
    c.fillStyle = cssColor(g);
    c.fillRect(x0, 0, w, H);
    if (i === 2) {
      c.fillStyle = cssColor(GROUND_COLORS.road);
      c.globalAlpha = 0.45;
      c.fillRect(x0, 0, w, H);
      c.globalAlpha = 1;
    }
    const cx = x0 + w / 2;
    const cy = H / 2 - 6;
    c.lineWidth = 6;
    c.strokeStyle = '#0b0d10';
    c.beginPath();
    c.arc(cx, cy, 15, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = cssColor(color);
    c.stroke();
    c.fillStyle = '#5b6350';
    c.beginPath();
    c.arc(cx, cy, 9, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#d8d6cf';
    c.font = '12px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText(labels[i] ?? '', cx, H - 8);
  });
}

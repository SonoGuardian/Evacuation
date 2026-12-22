import { MARKER_COLORS, type MarkerShape, marker, MARKERS, type MarkerId } from '../../../data/visuals';
import { type Ctx, U, hex } from './util';

/**
 * Canvas versions of the marker shapes (TASK 9e/9g) for the legend and the art board. In the game
 * the same shapes are drawn by MarkerPen; both follow MARKERS in src/data/visuals.ts.
 */
function stroke(c: Ctx, color: number, width = 2.4, dash: number[] = []): void {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.setLineDash(dash);
  c.strokeStyle = hex(MARKER_COLORS.dark, 0.8);
  c.lineWidth = width + 2;
  c.stroke();
  c.strokeStyle = hex(color);
  c.lineWidth = width;
  c.stroke();
  c.setLineDash([]);
}

const SHAPES: Record<MarkerShape, (c: Ctx, color: number) => void> = {
  chevron: (c, col) => {
    c.beginPath();
    c.moveTo(2, 30);
    c.lineTo(14, 22);
    stroke(c, col, 1.8);
    c.beginPath();
    c.moveTo(10, 9);
    c.lineTo(17, 19);
    c.lineTo(24, 9);
    stroke(c, col);
  },
  dashedChevron: (c, col) => {
    c.beginPath();
    c.moveTo(2, 30);
    c.lineTo(14, 22);
    stroke(c, col, 1.8, [3, 3]);
    c.beginPath();
    c.moveTo(10, 9);
    c.lineTo(17, 19);
    c.lineTo(24, 9);
    stroke(c, col, 2.4, [3, 2]);
  },
  bracket: (c, col) => {
    c.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = U / 2 + sx * 11;
      const y = U / 2 + sy * 11;
      c.moveTo(x - sx * 5, y);
      c.lineTo(x, y);
      c.lineTo(x, y - sy * 5);
    }
    c.moveTo(U / 2 - 3, U / 2);
    c.lineTo(U / 2 + 3, U / 2);
    c.moveTo(U / 2, U / 2 - 3);
    c.lineTo(U / 2, U / 2 + 3);
    stroke(c, col, 2);
  },
  hatchedRing: (c, col) => {
    c.save();
    c.beginPath();
    c.arc(U / 2, U / 2, 12, 0, Math.PI * 2);
    c.clip();
    c.beginPath();
    for (let d = -U; d < U * 2; d += 5) {
      c.moveTo(d, 0);
      c.lineTo(d + U, U);
    }
    c.strokeStyle = hex(col, 0.45);
    c.lineWidth = 1.2;
    c.stroke();
    c.restore();
    c.beginPath();
    c.arc(U / 2, U / 2, 12, 0, Math.PI * 2);
    stroke(c, col, 2);
  },
  plinthCase: (c, col) => {
    c.beginPath();
    c.arc(U / 2, U / 2, 12, 0, Math.PI * 2);
    stroke(c, col, 2);
    c.fillStyle = hex(MARKER_COLORS.dark);
    c.fillRect(8, 11, 16, 11);
    c.fillStyle = '#6a6250';
    c.fillRect(9.5, 12.5, 13, 8);
    c.strokeStyle = hex(col);
    c.lineWidth = 1.4;
    c.strokeRect(9.5, 12.5, 13, 8);
  },
  dashedQuestion: (c, col) => {
    c.fillStyle = hex(col, 0.15);
    c.beginPath();
    c.arc(U / 2, U / 2, 12, 0, Math.PI * 2);
    c.fill();
    stroke(c, col, 2, [3, 3]);
    c.fillStyle = hex(col);
    c.font = 'bold 14px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('?', U / 2, U / 2 + 1);
  },
  cornerMark: (c, col) => {
    c.strokeStyle = hex(col, 0.9);
    c.lineWidth = 1.4;
    c.strokeRect(6, 8, 20, 16);
    c.beginPath();
    c.moveTo(18, 8);
    c.lineTo(26, 8);
    c.lineTo(26, 16);
    c.closePath();
    c.fillStyle = hex(col);
    c.fill();
  },
  thinRing: (c, col) => {
    c.beginPath();
    c.arc(U / 2, U / 2, 12, 0, Math.PI * 2);
    c.strokeStyle = hex(col, 0.8);
    c.lineWidth = 1.2;
    c.stroke();
    c.fillStyle = hex(col);
    c.beginPath();
    c.arc(U / 2, U / 2, 2, 0, Math.PI * 2);
    c.fill();
  },
  edgeChevron: (c, col) => {
    c.fillStyle = hex(MARKER_COLORS.dark, 0.7);
    c.beginPath();
    c.arc(U / 2, U / 2, 12, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = hex(col);
    c.beginPath();
    c.moveTo(26, 16);
    c.lineTo(9, 7);
    c.lineTo(14, 16);
    c.lineTo(9, 25);
    c.closePath();
    c.fill();
  },
  outline: (c, col) => {
    for (const x of [9, 23]) {
      c.beginPath();
      c.arc(x, U / 2, 6, 0, Math.PI * 2);
      c.strokeStyle = hex(col, 0.6);
      c.lineWidth = 1.4;
      c.stroke();
    }
  },
};

/** Paint marker `id` into a 32 x 32 unit box (scale the context first). */
export function paintMarker(c: Ctx, id: MarkerId): void {
  const m = marker(id);
  SHAPES[m.shape](c, m.color);
}

export const MARKER_SHAPES_WITH_ART = Object.keys(SHAPES) as MarkerShape[];
export const ALL_MARKER_IDS: readonly MarkerId[] = MARKERS.map((m) => m.id);

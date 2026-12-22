import { MARKER_COLORS } from '../../../data/visuals';
import { rng } from '../hash';
import { type Ctx, type Drawer, U, circle, hex, line, rect } from './util';

/**
 * Effects, enemy-state badges and point-of-interest icons (TASK 9e/9g/9h). Badges and icons are
 * drawn at a fixed on-screen size by the views; all have a dark outline and a light edge.
 */
const DARK = MARKER_COLORS.dark;

function outline(c: Ctx, fill: number, width = 2.2): void {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = hex(DARK, 0.9);
  c.lineWidth = width + 2.4;
  c.stroke();
  c.strokeStyle = hex(fill);
  c.lineWidth = width;
  c.stroke();
}

function disc(c: Ctx, fill: number): void {
  circle(c, U / 2, U / 2, 13, DARK, 0.85);
  circle(c, U / 2, U / 2, 11.5, fill, 0.95);
}

const muzzle: Drawer = (c, p) => {
  const g = c.createRadialGradient(U / 2, U / 2, 0, U / 2, U / 2, 14);
  g.addColorStop(0, 'rgba(255,240,200,0.95)');
  g.addColorStop(0.4, 'rgba(240,190,110,0.6)');
  g.addColorStop(1, 'rgba(240,190,110,0)');
  c.fillStyle = g;
  c.beginPath();
  const spikes = 5 + p.variant;
  for (let i = 0; i <= spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const r = i % 2 ? 5 : 13;
    c.lineTo(U / 2 + Math.cos(a) * r, U / 2 + Math.sin(a) * r);
  }
  c.fill();
};

const impact: Drawer = (c, p) => {
  const next = rng(p.seed + 5);
  for (let i = 0; i < 8; i++) {
    const a = next() * Math.PI * 2;
    const r = 4 + next() * 8;
    line(c, U / 2, U / 2, U / 2 + Math.cos(a) * r, U / 2 + Math.sin(a) * r, p.variant ? 0xe8d6a8 : 0x9a948a, 1, 0.9);
  }
};

const stain: Drawer = (c, p) => {
  const next = rng(p.seed + p.variant * 11);
  for (let i = 0; i < 6; i++) circle(c, 10 + next() * 12, 10 + next() * 12, 3 + next() * 6, 0x2a1410, 0.35);
};

const dust: Drawer = (c, p) => {
  const next = rng(p.seed + 2);
  for (let i = 0; i < 7; i++) circle(c, 6 + next() * 20, 6 + next() * 20, 3 + next() * 4, 0xa8a090, 0.35);
};

const badges: Record<string, Drawer> = {
  'badge.sleeping': (c) => {
    disc(c, 0x5d646a);
    rect(c, 8, 14.5, 16, 3, 0xdfe3e6); // dim bar
  },
  'badge.wandering': (c) => {
    disc(c, 0x6c6a5c);
    c.beginPath();
    c.moveTo(8, 20);
    c.quadraticCurveTo(14, 9, 22, 13);
    c.moveTo(18, 10);
    c.lineTo(22, 13);
    c.lineTo(18, 16.5);
    outline(c, 0xf0ead8, 2);
  },
  'badge.chasing': (c) => {
    disc(c, MARKER_COLORS.danger);
    rect(c, 8, 12, 16, 3, 0x1a0c08);
    rect(c, 8, 17, 16, 3, 0x1a0c08);
  },
  'badge.investigating': (c) => {
    disc(c, 0x8a7a4c);
    for (const r of [4, 7.5]) {
      c.beginPath();
      c.arc(10, U / 2, r, -0.9, 0.9);
      outline(c, 0xf2e6c4, 1.6);
    }
  },
  'badge.ghost': (c) => {
    c.setLineDash([3, 2.4]);
    c.beginPath();
    c.arc(U / 2, U / 2, 11.5, 0, Math.PI * 2);
    outline(c, 0xc8ccb8, 1.6);
    c.setLineDash([]);
    c.fillStyle = hex(0xe6e8da);
    c.font = 'bold 15px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('?', U / 2, U / 2 + 1);
  },
};

const poi: Record<string, Drawer> = {
  'poi.container': (c) => {
    disc(c, 0x3a3328);
    c.beginPath();
    c.moveTo(U - 11, 8);
    c.lineTo(U - 8, 8);
    c.lineTo(U - 8, 11);
    c.rect(9, 11, 14, 11);
    outline(c, MARKER_COLORS.warm, 1.8);
  },
  'poi.item': (c) => {
    disc(c, 0x24383c);
    c.beginPath();
    c.rect(8, 12, 16, 10);
    c.moveTo(13, 12);
    c.lineTo(13, 9);
    c.lineTo(19, 9);
    c.lineTo(19, 12);
    outline(c, MARKER_COLORS.cyan, 1.8);
  },
  'poi.extraction': (c) => {
    disc(c, 0x2f3a2e);
    c.beginPath();
    c.moveTo(11, 24);
    c.lineTo(11, 8);
    c.lineTo(23, 12);
    c.lineTo(11, 16);
    outline(c, MARKER_COLORS.zone, 2);
  },
  'poi.hint': (c) => {
    c.setLineDash([3, 2.4]);
    c.beginPath();
    c.arc(U / 2, U / 2, 11.5, 0, Math.PI * 2);
    outline(c, MARKER_COLORS.cyan, 1.6);
    c.setLineDash([]);
    c.fillStyle = hex(MARKER_COLORS.cyan);
    c.font = 'bold 15px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('?', U / 2, U / 2 + 1);
  },
  'poi.door': (c) => {
    rect(c, 6, 13, 20, 6, DARK, 0.9);
    rect(c, 7.5, 14.5, 17, 3, 0xc9a77a);
  },
};

export const FX_DRAWERS = {
  'effect.muzzle': muzzle,
  'effect.impact': impact,
  'effect.stain': stain,
  'effect.dust': dust,
  ...badges,
  ...poi,
} as Record<
  | 'effect.muzzle' | 'effect.impact' | 'effect.stain' | 'effect.dust'
  | 'badge.sleeping' | 'badge.wandering' | 'badge.chasing' | 'badge.investigating' | 'badge.ghost'
  | 'poi.container' | 'poi.item' | 'poi.extraction' | 'poi.hint' | 'poi.door',
  Drawer
>;

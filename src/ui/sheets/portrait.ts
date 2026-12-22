import { ACCENTS, HAIR_COLORS, SKIN_TONES, type SoldierLook, UNIFORMS } from '../../data/units/looks';

/**
 * Character sheet portrait (TASK 11e): a small front-facing bust painted from the soldier's
 * SoldierLook, so the face card matches the in-game body colours. Procedural, no image files.
 */
const css = (c: number, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
const shade = (c: number, k: number) => {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
};

export function paintPortrait(c: CanvasRenderingContext2D, look: SoldierLook, size: number, fallen = false): void {
  const skin = SKIN_TONES[look.skin % SKIN_TONES.length];
  const hair = HAIR_COLORS[look.hair % HAIR_COLORS.length];
  const uniform = UNIFORMS[look.uniform % UNIFORMS.length].color;
  const accent = ACCENTS[look.accent % ACCENTS.length];
  const s = size;
  c.clearRect(0, 0, s, s);
  c.fillStyle = '#16191b';
  c.fillRect(0, 0, s, s);
  const g = c.createRadialGradient(s * 0.5, s * 0.35, s * 0.1, s * 0.5, s * 0.5, s * 0.75);
  g.addColorStop(0, 'rgba(255,255,255,0.06)');
  g.addColorStop(1, 'rgba(0,0,0,0.25)');
  c.fillStyle = g;
  c.fillRect(0, 0, s, s);
  // Shoulders and collar.
  c.fillStyle = css(uniform);
  c.beginPath();
  c.moveTo(s * 0.08, s);
  c.quadraticCurveTo(s * 0.12, s * 0.7, s * 0.5, s * 0.68);
  c.quadraticCurveTo(s * 0.88, s * 0.7, s * 0.92, s);
  c.fill();
  c.fillStyle = css(shade(uniform, 0.75));
  c.beginPath();
  c.moveTo(s * 0.36, s * 0.7);
  c.lineTo(s * 0.5, s * 0.84);
  c.lineTo(s * 0.64, s * 0.7);
  c.fill();
  c.fillStyle = css(accent);
  c.fillRect(s * 0.2, s * 0.8, s * 0.1, s * 0.07);
  // Neck and head.
  c.fillStyle = css(shade(skin, 0.85));
  c.fillRect(s * 0.43, s * 0.58, s * 0.14, s * 0.13);
  c.fillStyle = css(skin);
  c.beginPath();
  c.ellipse(s * 0.5, s * 0.43, s * 0.17, s * 0.2, 0, 0, Math.PI * 2);
  c.fill();
  // Hair under the headgear.
  c.fillStyle = css(hair);
  if (look.headgear !== 'helmet') {
    c.beginPath();
    c.ellipse(s * 0.5, s * 0.3, s * 0.18, s * (look.hairStyle === 1 ? 0.12 : 0.09), 0, Math.PI, Math.PI * 2);
    c.fill();
  }
  // Eyes and mouth: small, flat, grim.
  c.fillStyle = 'rgba(20,20,20,0.85)';
  c.fillRect(s * 0.42, s * 0.42, s * 0.04, s * 0.025);
  c.fillRect(s * 0.54, s * 0.42, s * 0.04, s * 0.025);
  c.fillStyle = css(shade(skin, 0.6));
  c.fillRect(s * 0.45, s * 0.53, s * 0.1, s * 0.015);
  paintHeadgear(c, look.headgear, s, accent);
  if (fallen) {
    c.fillStyle = 'rgba(10,10,10,0.55)';
    c.fillRect(0, 0, s, s);
  }
}

function paintHeadgear(c: CanvasRenderingContext2D, headgear: SoldierLook['headgear'], s: number, accent: number): void {
  const olive = 0x4a5040;
  switch (headgear) {
    case 'helmet':
      c.fillStyle = css(olive);
      c.beginPath();
      c.ellipse(s * 0.5, s * 0.33, s * 0.21, s * 0.15, 0, Math.PI, Math.PI * 2);
      c.fill();
      c.fillRect(s * 0.29, s * 0.32, s * 0.42, s * 0.04);
      break;
    case 'cap':
      c.fillStyle = css(shade(accent, 0.8));
      c.beginPath();
      c.ellipse(s * 0.5, s * 0.3, s * 0.18, s * 0.11, 0, Math.PI, Math.PI * 2);
      c.fill();
      c.fillRect(s * 0.36, s * 0.29, s * 0.3, s * 0.035);
      break;
    case 'beanie':
      c.fillStyle = css(0x3a3d40);
      c.beginPath();
      c.ellipse(s * 0.5, s * 0.3, s * 0.185, s * 0.13, 0, Math.PI, Math.PI * 2);
      c.fill();
      c.fillRect(s * 0.315, s * 0.28, s * 0.37, s * 0.05);
      break;
    case 'bandana':
      c.fillStyle = css(accent);
      c.fillRect(s * 0.33, s * 0.3, s * 0.34, s * 0.045);
      break;
    case 'none':
      break;
  }
}

/** A canvas element with the portrait (device-pixel sharp). */
export function portrait(look: SoldierLook, cssSize = 72, fallen = false): HTMLCanvasElement {
  const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  const canvas = document.createElement('canvas');
  canvas.className = 'sheet-portrait';
  canvas.width = canvas.height = Math.round(cssSize * dpr);
  canvas.style.width = canvas.style.height = `${cssSize}px`;
  canvas.setAttribute('aria-hidden', 'true');
  const c = canvas.getContext('2d');
  if (c) paintPortrait(c, look, canvas.width, fallen);
  return canvas;
}

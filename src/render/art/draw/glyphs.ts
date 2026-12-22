import { type Ctx, type Drawer, U, hex } from './util';

/**
 * Building glyphs shown at roof centres (TASK 9c): simple pictograms in the TASK 7 icon style
 * (2 px strokes, rounded joins), light with a dark halo so they read on any roof.
 */
const LIGHT = 0xe9e4d6;
const DARK = 0x0d0f11;

function glyph(build: (c: Ctx) => void): Drawer {
  return (c) => {
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.save();
    c.translate(4, 4);
    c.scale(1, 1);
    c.beginPath();
    build(c);
    c.strokeStyle = hex(DARK, 0.85);
    c.lineWidth = 5;
    c.stroke();
    c.strokeStyle = hex(LIGHT);
    c.lineWidth = 2.2;
    c.stroke();
    c.restore();
  };
}

export const GLYPH_DRAWERS = {
  'glyph.house': glyph((c) => {
    c.moveTo(3, 12); c.lineTo(12, 4); c.lineTo(21, 12); c.moveTo(6, 10); c.lineTo(6, 21); c.lineTo(18, 21); c.lineTo(18, 10);
    c.moveTo(10, 21); c.lineTo(10, 15); c.lineTo(14, 15); c.lineTo(14, 21);
  }),
  'glyph.shop': glyph((c) => {
    c.moveTo(3, 9); c.lineTo(5, 4); c.lineTo(19, 4); c.lineTo(21, 9); c.lineTo(3, 9);
    c.moveTo(5, 9); c.lineTo(5, 21); c.lineTo(19, 21); c.lineTo(19, 9); c.moveTo(9, 21); c.lineTo(9, 14); c.lineTo(15, 14); c.lineTo(15, 21);
  }),
  'glyph.clinic': glyph((c) => {
    c.moveTo(9, 3); c.lineTo(15, 3); c.lineTo(15, 9); c.lineTo(21, 9); c.lineTo(21, 15); c.lineTo(15, 15); c.lineTo(15, 21);
    c.lineTo(9, 21); c.lineTo(9, 15); c.lineTo(3, 15); c.lineTo(3, 9); c.lineTo(9, 9); c.closePath();
  }),
  'glyph.police': glyph((c) => {
    c.moveTo(12, 3); c.lineTo(20, 6); c.lineTo(20, 12); c.quadraticCurveTo(19, 19, 12, 22); c.quadraticCurveTo(5, 19, 4, 12); c.lineTo(4, 6); c.closePath();
    c.moveTo(12, 8); c.lineTo(13.5, 11.5); c.lineTo(17, 12); c.lineTo(14, 14); c.lineTo(15, 17.5); c.lineTo(12, 15.5); c.lineTo(9, 17.5); c.lineTo(10, 14); c.lineTo(7, 12); c.lineTo(10.5, 11.5); c.closePath();
  }),
  'glyph.school': glyph((c) => {
    c.moveTo(12, 6); c.quadraticCurveTo(7, 3, 3, 5); c.lineTo(3, 19); c.quadraticCurveTo(7, 17, 12, 20); c.quadraticCurveTo(17, 17, 21, 19); c.lineTo(21, 5); c.quadraticCurveTo(17, 3, 12, 6); c.lineTo(12, 20);
  }),
  'glyph.supermarket': glyph((c) => {
    c.moveTo(2, 4); c.lineTo(5, 4); c.lineTo(8, 16); c.lineTo(19, 16); c.lineTo(21, 7); c.lineTo(6, 7);
    c.moveTo(10, 20); c.arc(9, 20, 1, 0, Math.PI * 2); c.moveTo(19, 20); c.arc(18, 20, 1, 0, Math.PI * 2);
  }),
  'glyph.warehouse': glyph((c) => {
    c.rect(4, 5, 16, 15); c.moveTo(4, 10); c.lineTo(20, 10); c.moveTo(4, 5); c.lineTo(20, 20); c.moveTo(20, 10); c.lineTo(10, 20);
  }),
  'glyph.apartments': glyph((c) => {
    c.rect(5, 3, 14, 18); c.moveTo(9, 7); c.lineTo(10, 7); c.moveTo(14, 7); c.lineTo(15, 7); c.moveTo(9, 11); c.lineTo(10, 11);
    c.moveTo(14, 11); c.lineTo(15, 11); c.moveTo(9, 15); c.lineTo(10, 15); c.moveTo(14, 15); c.lineTo(15, 15); c.moveTo(11, 21); c.lineTo(11, 18); c.lineTo(13, 18); c.lineTo(13, 21);
  }),
  'glyph.gasstation': glyph((c) => {
    c.moveTo(12, 3); c.bezierCurveTo(12, 3, 5, 11, 5, 15); c.arc(12, 15, 7, Math.PI, 0, true); c.bezierCurveTo(19, 11, 12, 3, 12, 3);
  }),
  'glyph.parking': glyph((c) => {
    c.rect(3, 3, 18, 18); c.moveTo(9, 17); c.lineTo(9, 7); c.lineTo(13, 7); c.quadraticCurveTo(16.5, 7, 16.5, 10); c.quadraticCurveTo(16.5, 13, 13, 13); c.lineTo(9, 13);
  }),
} as const;

/** Glyphs fit a 24-unit box inside the 32-unit tile. */
export const GLYPH_BOX = U;

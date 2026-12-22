import { ACTIVE_UNIT_PACK } from '../../data/art/unitPack';
import { getRole } from '../../data/roles';
import { SOLDIER_CLIPS, ZOMBIE_CLIPS, type ClipName } from '../../data/units/anim';
import { UNIT_ART, UNIT_KINDS, UNIT_KIND_DEFS, type UnitKind } from '../../data/units/unitKinds';
import { OUTFIT_SETS, ZOMBIE_SKIN } from '../../data/units/outfits';
import { t } from '../../i18n/en';
import { generateLook } from '../../sim/look';
import type { AnimPick } from '../../render/units/animator';
import { ROLE_GEAR, defaultSoldierColors } from '../../render/units/appearance';
import { type BodyColors, type Headgear, outlineCanvas, paintSoldier, paintZombie } from '../../render/units/bodyPainter';
import { lookColors } from '../../render/units/looks';
import { motionOffset } from '../../render/units/motion';
import { soldierPose, zombiePose } from '../../render/units/poses';
import { uiButton } from '../components/button';
import { el } from '../dom';

const CELL = 72;
const FACINGS = [0, 2, 4, 6, 8, 10, 12, 14];

interface Body {
  kind: UnitKind;
  colors: BodyColors;
  headgear: Headgear;
  hairStyle: number;
  torn: boolean;
}

/**
 * Unit board (TASK 10f, dev `?screen=unitboard`): every unit kind x clip x 8 facings, animated with the
 * same pose and motion rules as the game, zombie outfit variants, 24 generated soldier looks, sprite vs
 * procedural flags, a speed slider and pause.
 */
export function unitBoard(root: HTMLElement): void {
  const s = t.art.unitBoard;
  const state = { speed: 1, paused: false, time: 0 };
  const board = el('div', 'artboard');
  const bar = el('div', 'artboard-bar');
  const speed = document.createElement('input');
  speed.type = 'range';
  speed.min = '0.25';
  speed.max = '3';
  speed.step = '0.25';
  speed.value = '1';
  speed.setAttribute('aria-label', s.speed);
  speed.addEventListener('input', () => (state.speed = Number(speed.value)));
  const pause = uiButton({ label: s.pause, onPress: () => (state.paused = !state.paused, pause.setLabel(state.paused ? s.play : s.pause)) });
  bar.append(el('strong', '', s.title), el('span', 'artboard-summary', s.speed), speed, pause.el);
  const body = el('div', 'artboard-body');
  board.append(bar, body);
  root.replaceChildren(board);

  const rows: { canvas: HTMLCanvasElement; body: Body; clip: ClipName; facings: number[] }[] = [];
  const section = (title: string, flag?: string) => {
    const h = el('h3', '', title);
    if (flag) h.append(el('span', `artboard-flag ${flag}`, flag));
    body.append(h);
  };
  const row = (label: string, b: Body, clip: ClipName, facings = FACINGS) => {
    const wrap = el('figure', 'artboard-cell');
    const c = document.createElement('canvas');
    c.width = CELL * facings.length * 2;
    c.height = CELL * 2;
    c.style.width = `${CELL * facings.length}px`;
    c.style.height = `${CELL}px`;
    wrap.append(c, el('figcaption', '', label));
    body.append(wrap);
    rows.push({ canvas: c, body: b, clip, facings });
  };

  for (const kind of UNIT_KINDS) {
    const sprite = ACTIVE_UNIT_PACK?.kinds[kind] ? 'sprite' : 'procedural';
    section(kind, sprite);
    const role = kind.startsWith('soldier.') ? (kind.slice(8) as 'assault') : null;
    const b: Body = { kind, colors: role ? defaultSoldierColors(role) : zombieColors(0), headgear: 'helmet', hairStyle: 0, torn: false };
    for (const clip of role ? SOLDIER_CLIPS : ZOMBIE_CLIPS) row(clip, b, clip);
  }
  section(s.outfits);
  Object.entries(OUTFIT_SETS).forEach(([set, outfits], i) => {
    outfits.forEach((o, j) => row(`${set} ${j}`, { kind: 'zombie.walker', colors: { ...zombieColors(i + j), uniform: o.clothes, accent: o.accent }, headgear: 'none', hairStyle: 0, torn: j % 2 === 1 }, 'shamble', [2]));
  });
  section(s.looks);
  for (let id = 1; id <= 24; id++) {
    const look = generateLook('unitboard', id, id > 18);
    row(`#${id}`, { kind: 'soldier.assault', colors: lookColors(look), headgear: look.headgear, hairStyle: look.hairStyle ?? 0, torn: false }, 'idle', [2]);
  }

  let last = performance.now();
  const frame = (now: number) => {
    if (!board.isConnected) return;
    if (!state.paused) state.time += ((now - last) / 1000) * state.speed;
    last = now;
    for (const r of rows) draw(r.canvas, r.body, r.clip, r.facings, state.time);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function zombieColors(i: number): BodyColors {
  return { skin: ZOMBIE_SKIN[i % ZOMBIE_SKIN.length], hair: 0x2b2a24, uniform: 0x4e5248, accent: 0x3a3c36, gear: 0x3a3c36 };
}

function draw(canvas: HTMLCanvasElement, b: Body, clip: ClipName, facings: number[], time: number): void {
  const c = canvas.getContext('2d');
  if (!c) return;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#2a2d30';
  c.fillRect(0, 0, canvas.width, canvas.height);
  const k = UNIT_KIND_DEFS[b.kind];
  const px = CELL * 2 * 0.95;
  const soldier = b.kind.startsWith('soldier.');
  const role = soldier ? (b.kind.slice(8) as 'assault' | 'marksman' | 'medic') : null;
  const tmp = document.createElement('canvas');
  tmp.width = CELL * 2;
  tmp.height = CELL * 2;
  facings.forEach((facing, i) => {
    const t = tmp.getContext('2d')!;
    t.setTransform(1, 0, 0, 1, 0, 0);
    t.clearRect(0, 0, tmp.width, tmp.height);
    const pick: AnimPick = { clip, wanted: clip, frame: 0, t: oneShot(clip) ? time % 0.8 : time, rotation: 0, dir: 0, hit: clip === 'hit' && time % 0.6 < 0.2 };
    const m = motionOffset(pick, facing);
    t.translate(CELL + m.dx * px, CELL + m.dy * px);
    t.rotate((facing * Math.PI) / 8);
    t.scale(px * k.scale * m.scale, px * k.scale * m.scale);
    if (role) paintSoldier(t, { colors: b.colors, headgear: b.headgear, hairStyle: b.hairStyle, gear: ROLE_GEAR[role], weapon: getRole(role).weaponId, pose: soldierPose(clip) }, k);
    else paintZombie(t, { colors: b.colors, torn: b.torn, pose: zombiePose(clip) }, k);
    const out = outlineCanvas(tmp, soldier ? UNIT_ART.outline.soldier : UNIT_ART.outline.zombie, 2);
    c.globalAlpha = m.alpha;
    c.drawImage(out, i * CELL * 2, 0);
    if (pick.hit) {
      c.globalAlpha = 0.5;
      c.fillStyle = '#f4eee0';
      c.fillRect(i * CELL * 2 + CELL * 0.6, CELL * 0.6, CELL * 0.8, CELL * 0.8);
    }
    c.globalAlpha = 1;
  });
}

function oneShot(clip: ClipName): boolean {
  return clip === 'shoot' || clip === 'attack' || clip === 'death' || clip === 'hit';
}

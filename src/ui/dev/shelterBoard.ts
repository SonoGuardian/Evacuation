import { ACTIVE_SHELTER_PACK, shelterArtKeys } from '../../data/art/shelterPack';
import { MODULE_IDS, type ModuleId } from '../../data/modules';
import { SHELTER_GEOM } from '../../data/shelterRooms';
import { t } from '../../i18n/en';
import { bakeRoom, FALLBACK_ONLY, type RoomSpec, type ShelterArtSource } from '../../render/shelter/roomPainter';
import { shelterArt } from '../../render/shelter/shelterArt';
import { bakeLayer, paintHatch, paintRuins, paintSky } from '../../render/shelter/surfaceRenderer';
import { uiButton } from '../components/button';
import { el } from '../dom';
import type { TimeOfDay } from '../base/shelterView';

/**
 * Shelter art board (TASK 14g), `?screen=shelterboard`: every room x level x dressing stage, every
 * state, the surface at each time of day and weather, badges and the key list, with a toggle
 * between the art pack and the procedural fallback. One screenshot reviews the whole set.
 */
const RES = 0.75;
const TIMES: TimeOfDay[] = ['day', 'dusk', 'night'];

export function shelterBoard(root: HTMLElement): void {
  let fallback = true;
  const board = el('div', 'artboard');
  const body = el('div', 'artboard-body');
  const bar = el('div', 'artboard-bar');
  const keys = shelterArtKeys();
  const draw = () => body.replaceChildren(...sections(fallback ? FALLBACK_ONLY : shelterArt(false)));
  bar.append(
    el('strong', '', 'Shelter art board'),
    uiButton({
      label: 'Toggle fallback art',
      onPress: () => {
        fallback = !fallback;
        draw();
      },
    }).el,
    el('span', 'artboard-summary', `${keys.length} keys · ${keys.filter((k) => k.fallbackOnly).length} fallback-only · pack: ${ACTIVE_SHELTER_PACK?.id ?? 'none (procedural)'}`),
  );
  board.append(bar, body);
  root.replaceChildren(board);
  draw();
}

function canvasOf(c: HTMLCanvasElement, label: string): HTMLElement {
  const fig = el('figure', 'artboard-cell');
  c.style.width = `${c.width / RES / 1.5}px`;
  fig.append(c, el('figcaption', '', label));
  return fig;
}

function room(spec: RoomSpec, label: string, art: ShelterArtSource): HTMLElement {
  return canvasOf(bakeRoom(spec, RES, art), label);
}

function sections(art: ShelterArtSource): HTMLElement[] {
  const out: HTMLElement[] = [];
  const group = (title: string, items: HTMLElement[]) => {
    const s = el('section', 'artboard-kind');
    const cells = el('div', 'artboard-cells');
    cells.append(...items);
    s.append(el('h3', '', title), cells);
    out.push(s);
  };
  for (const id of MODULE_IDS) {
    const name = t.base.modules[id as ModuleId]?.name ?? id;
    const items: HTMLElement[] = [];
    for (let level = 1; level <= 3; level++) for (let fill = 0; fill <= 4; fill++) items.push(room({ state: 'built', moduleId: id, level, fill, seed: 1 }, `L${level} · stage ${fill}`, art));
    group(name, items);
  }
  group('States', [
    room({ state: 'empty', seed: 1 }, 'empty', art),
    room({ state: 'locked', next: true, seed: 3 }, 'locked (next)', art),
    room({ state: 'locked', seed: 5 }, 'locked', art),
  ]);
  const W = SHELTER_GEOM.cellW * 3;
  group(
    'Surface',
    TIMES.map((time) =>
      canvasOf(
        bakeLayer(W, SHELTER_GEOM.surfaceH, RES, (c) => {
          paintSky(c, W, time);
          paintRuins(c, W, 0, 1234);
          paintRuins(c, W, 1, 1235);
          paintHatch(c);
        }),
        time,
      ),
    ),
  );
  const badges = el('div', 'artboard-cells');
  for (const [id, label] of Object.entries(t.base.view.badges)) badges.append(el('span', 'artboard-flag sprite', `${t.base.view.badgeIcons[id] ?? ''} ${label}`));
  group('Badges', [badges]);
  const list = el('pre', 'artboard-summary');
  list.textContent = shelterArtKeys()
    .map((k) => `P${k.priority} ${k.key}${k.fallbackOnly ? ' (fallback only)' : ''}`)
    .join('\n');
  group('Keys', [list]);
  return out;
}

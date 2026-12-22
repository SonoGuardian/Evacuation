import type { ViewRequests } from '../input/viewRequests';
import { paintSwatch } from '../render/art/swatch';
import type { World } from '../sim/world';
import { el } from './dom';
import { inspectTile } from './viewmodels/inspectVM';

const MARGIN = 12;
const OFFSET = 18;

/**
 * Inspect card (TASK 9g): icon, name, a one-line rule and the building line, next to the hovered or
 * long-pressed tile. Read-only; it never blocks input (pointer-events: none).
 */
export class InspectCard {
  readonly root = el('div', 'inspect-card hidden');
  private readonly icon = el('canvas', 'inspect-icon');
  private readonly name = el('strong', 'inspect-name');
  private readonly rule = el('span', 'inspect-rule');
  private readonly building = el('span', 'inspect-building');
  private key = '';

  constructor() {
    const text = el('div', 'inspect-text');
    text.append(this.name, this.rule, this.building);
    this.root.append(this.icon, text);
    this.root.setAttribute('role', 'status');
  }

  update(world: World, view: ViewRequests): void {
    const req = view.inspect;
    if (!req || !view.memory) {
      this.root.classList.add('hidden');
      this.key = '';
      return;
    }
    const card = inspectTile(world, req.tile, { seen: view.memory.seen, doors: view.memory.doors, visibleZombies: view.visibleZombies });
    const key = JSON.stringify([req, card]);
    if (key === this.key) return;
    this.key = key;
    this.name.textContent = card.name;
    this.rule.textContent = card.rule;
    this.building.textContent = card.building?.join(' · ') ?? '';
    this.building.classList.toggle('hidden', !card.building);
    this.icon.classList.toggle('hidden', !card.icon);
    if (card.icon) paintSwatch(this.icon, card.icon, 36);
    this.root.classList.remove('hidden');
    const w = this.root.offsetWidth;
    const h = this.root.offsetHeight;
    const x = Math.min(window.innerWidth - w - MARGIN, Math.max(MARGIN, req.cssX + OFFSET));
    const y = Math.min(window.innerHeight - h - MARGIN, Math.max(MARGIN, req.cssY - h - OFFSET));
    this.root.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
}

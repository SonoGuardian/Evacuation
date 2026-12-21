import { DEV_TOOLS } from '../data/dev';
import { t } from '../i18n/en';
import type { DevState } from '../input/devState';
import { devRefillAmmo, devSpawnZombie } from '../sim/commands';
import type { SimController } from '../sim/controller';
import { tileOf } from '../sim/types';
import { isAlive } from '../sim/unit';
import { button, el } from './dom';

/** Testing panel: spawn zombies, reveal the map, refill ammo. Hidden behind the "Dev" button. */
export class DevMenu {
  readonly toggle: HTMLButtonElement;
  readonly panel = el('div', 'dev-panel hidden');
  private readonly placeBtn: HTMLButtonElement;
  private readonly revealBtn: HTMLButtonElement;

  constructor(
    private readonly controller: SimController,
    private readonly dev: DevState,
  ) {
    this.toggle = button('dev', t.dev.open, () => this.panel.classList.toggle('hidden'));
    this.placeBtn = button('dev-item', t.dev.placeWalker, () => {
      dev.placing = dev.placing ? null : 'walker';
      if (dev.placing) this.panel.classList.add('hidden'); // free the map for tapping
    });
    this.revealBtn = button('dev-item', t.dev.reveal, () => {
      dev.revealMap = !dev.revealMap;
    });
    this.panel.append(
      el('h3', '', t.dev.title),
      this.placeBtn,
      button('dev-item', t.dev.walkerNearSquad, () => this.spawnNearSquad()),
      this.revealBtn,
      button('dev-item', t.dev.refillAmmo, () => this.refill()),
      el('p', 'dev-hint', t.dev.hint),
    );
    if (!DEV_TOOLS.enabled) this.toggle.classList.add('hidden');
  }

  update(): void {
    this.placeBtn.classList.toggle('active', this.dev.placing !== null);
    this.revealBtn.classList.toggle('active', this.dev.revealMap);
    this.toggle.classList.toggle('active', this.dev.placing !== null);
  }

  private spawnNearSquad(): void {
    const lead = this.controller.world.units.find(isAlive);
    if (!lead) return;
    const tile = tileOf(lead.pos);
    this.controller.issue(devSpawnZombie('walker', { x: tile.x + DEV_TOOLS.nearSquadOffset, y: tile.y }));
  }

  private refill(): void {
    this.controller.issue(devRefillAmmo(this.controller.world.units.filter(isAlive).map((u) => u.id)));
  }
}

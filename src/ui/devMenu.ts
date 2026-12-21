import { DEV_TOOLS } from '../data/dev';
import { ZOMBIES, type ZombieTypeId } from '../data/zombies';
import { t } from '../i18n/en';
import type { DevState } from '../input/devState';
import { devCompleteObjective, devRefillAmmo, devSpawnZombie, devTeleport } from '../sim/commands';
import type { SimController } from '../sim/controller';
import { tileOf } from '../sim/types';
import { isAlive } from '../sim/unit';
import { button, el } from './dom';

/** Testing panel: spawn zombies, reveal the map, refill ammo, teleport, complete the objective. Hidden behind the "Dev" button. */
export class DevMenu {
  readonly toggle: HTMLButtonElement;
  readonly panel = el('div', 'dev-panel hidden');
  private readonly placeBtns = new Map<ZombieTypeId, HTMLButtonElement>();
  private readonly revealBtn: HTMLButtonElement;
  private readonly teleportBtn: HTMLButtonElement;

  constructor(
    private readonly controller: SimController,
    private readonly dev: DevState,
  ) {
    this.toggle = button('dev', t.dev.open, () => this.panel.classList.toggle('hidden'));
    this.panel.append(el('h3', '', t.dev.title));
    for (const type of Object.keys(ZOMBIES) as ZombieTypeId[]) {
      const name = t.zombies[type];
      const place = button('dev-item', t.dev.placeZombie(name), () => {
        dev.placing = dev.placing === type ? null : type;
        if (dev.placing) this.panel.classList.add('hidden'); // free the map for tapping
      });
      this.placeBtns.set(type, place);
      this.panel.append(place, button('dev-item', t.dev.nearSquad(name), () => this.spawnNearSquad(type)));
    }
    this.teleportBtn = button('dev-item', t.dev.teleport, () => this.teleport());
    this.revealBtn = button('dev-item', t.dev.reveal, () => {
      dev.revealMap = !dev.revealMap;
    });
    this.panel.append(
      this.revealBtn,
      button('dev-item', t.dev.refillAmmo, () => this.refill()),
      this.teleportBtn,
      button('dev-item', t.dev.complete, () => controller.issue(devCompleteObjective())),
      el('p', 'dev-hint', t.dev.hint),
    );
    if (!DEV_TOOLS.enabled) this.toggle.classList.add('hidden');
  }

  update(): void {
    for (const [type, btn] of this.placeBtns) btn.classList.toggle('active', this.dev.placing === type);
    this.revealBtn.classList.toggle('active', this.dev.revealMap);
    this.toggle.classList.toggle('active', this.dev.placing !== null);
    this.teleportBtn.disabled = this.controller.world.objective.zone === null;
  }

  private spawnNearSquad(type: ZombieTypeId): void {
    const lead = this.controller.world.units.find(isAlive);
    if (!lead) return;
    const tile = tileOf(lead.pos);
    this.controller.issue(devSpawnZombie(type, { x: tile.x + DEV_TOOLS.nearSquadOffset, y: tile.y }));
  }

  private teleport(): void {
    const zone = this.controller.world.objective.zone;
    if (zone) this.controller.issue(devTeleport(this.livingIds(), zone));
  }

  private livingIds(): number[] {
    return this.controller.world.units.filter(isAlive).map((u) => u.id);
  }

  private refill(): void {
    this.controller.issue(devRefillAmmo(this.controller.world.units.filter(isAlive).map((u) => u.id)));
  }
}

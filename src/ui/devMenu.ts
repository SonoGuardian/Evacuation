import { DEV_TOOLS } from '../data/dev';
import { ZOMBIES, type ZombieTypeId } from '../data/zombies';
import { t } from '../i18n/en';
import type { DevState } from '../input/devState';
import type { ViewRequests } from '../input/viewRequests';
import { devBarkControls } from './devBarks';
import { RESOURCE_IDS } from '../data/resources';
import { devCompleteObjective, devFillHaul, devGiveResource, devOpenDoors, devRefillAmmo, devReinforcements, devSetLoad, devSpawnZombie, devTeleport } from '../sim/commands';
import { resourceAmount } from './resourceText';
import type { SimController } from '../sim/controller';
import { tileOf } from '../sim/types';
import { isAlive } from '../sim/unit';
import { button, el, setText } from './dom';

/** Testing panel: spawn zombies, reveal the map, refill ammo, teleport, complete the objective. Hidden behind the "Dev" button. */
export class DevMenu {
  readonly toggle: HTMLButtonElement;
  readonly panel = el('div', 'dev-panel hidden');
  private readonly placeBtns = new Map<ZombieTypeId, HTMLButtonElement>();
  private readonly revealBtn: HTMLButtonElement;
  private readonly teleportBtn: HTMLButtonElement;
  private readonly buildingBtn: HTMLButtonElement;
  private readonly reinforceBtn: HTMLButtonElement;
  /** Next building the "Teleport to building" button sends the squad to (cycles). */
  private building = 0;

  constructor(
    private readonly controller: SimController,
    private readonly dev: DevState,
    view: ViewRequests,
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
      button('dev-item', t.dev.openDoors, () => controller.issue(devOpenDoors())),
    );
    this.buildingBtn = button('dev-item', '', () => this.teleportToBuilding());
    this.reinforceBtn = button('dev-item', t.dev.reinforcements, () => controller.issue(devReinforcements()));
    this.panel.append(this.buildingBtn, this.reinforceBtn);
    if (controller.world.carryWeight) {
      this.panel.append(button('dev-item', t.dev.fillHaul, () => controller.issue(devFillHaul())));
      for (const f of DEV_TOOLS.loadFractions) this.panel.append(button('dev-item', t.dev.setLoad(Math.round(f * 100)), () => controller.issue(devSetLoad(f))));
    }
    for (const id of RESOURCE_IDS) this.panel.append(button('dev-item', t.dev.give(resourceAmount(id, 1)), () => controller.issue(devGiveResource(id, 1))));
    this.panel.append(devBarkControls(view));
    this.panel.append(el('p', 'dev-hint', t.dev.hint));
    if (!DEV_TOOLS.enabled) this.toggle.classList.add('hidden');
  }

  update(): void {
    for (const [type, btn] of this.placeBtns) btn.classList.toggle('active', this.dev.placing === type);
    this.revealBtn.classList.toggle('active', this.dev.revealMap);
    this.toggle.classList.toggle('active', this.dev.placing !== null);
    this.teleportBtn.disabled = this.controller.world.objective.zone === null;
    const buildings = this.controller.world.map.buildings;
    const b = buildings[this.building % Math.max(1, buildings.length)];
    setText(this.buildingBtn, b ? t.dev.teleportBuilding(b.id, t.run.briefing.buildingTypes[b.type] ?? b.type) : t.dev.teleportBuilding(0, '-'));
    this.buildingBtn.disabled = !b;
    const p = this.controller.world.pressure;
    this.reinforceBtn.disabled = !p || p.spawned >= p.cfg.maxTotal;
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

  /** Teleport the squad into the next building (by id, cycling), centre of its footprint. */
  private teleportToBuilding(): void {
    const buildings = this.controller.world.map.buildings;
    if (!buildings.length) return;
    const b = buildings[this.building % buildings.length];
    this.building = (this.building + 1) % buildings.length;
    this.controller.issue(devTeleport(this.livingIds(), { x: b.x + Math.floor(b.w / 2), y: b.y + Math.floor(b.h / 2) }));
  }

  private livingIds(): number[] {
    return this.controller.world.units.filter(isAlive).map((u) => u.id);
  }

  private refill(): void {
    this.controller.issue(devRefillAmmo(this.controller.world.units.filter(isAlive).map((u) => u.id)));
  }
}

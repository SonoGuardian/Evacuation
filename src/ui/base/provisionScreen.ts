import { replaceKeepingScroll } from './keepScroll';
import { WEAPONS, type WeaponId, getWeapon } from '../../data/weapons';
import { ammoResource } from '../../data/resources';
import { t } from '../../i18n/en';
import { type ExpeditionPlan, autoFill, fromLastLoadout, squadOptions, startExpedition } from '../../sim/base/provision';
import { candidateCount, squadSizeCap } from '../../sim/base/effects';
import { soldierCapacity } from '../../sim/load';
import type { BaseState } from '../../sim/base/types';
import { weaponOf } from '../../sim/run/roster';
import type { RunState, SoldierState } from '../../sim/run/types';
import { uiButton } from '../components/button';
import { card, chip, sectionTitle } from '../components/card';
import { toast } from '../components/toast';
import { el } from '../dom';
import { loadSquadPrefs } from '../squadPrefs';
import { provisionSummary } from '../viewmodels/provisionVM';
import { loadBase, saveBase } from './baseStore';
import { loadBar, openPlanGear } from './provisionGear';
import { flowStepper } from '../components/flowStepper';
import { openPrepGear, takePendingPick } from '../gear/prepGear';
import { slotsFor } from '../gear/gearVM';
import { readinessList } from '../components/readinessList';
import { topBar } from '../components/topBar';
import { openStorage } from './storageScreen';
import { type FixTarget, buildReadiness, prepareInput } from '../viewmodels/readinessVM';

export interface ProvisionHost {
  root: HTMLElement;
  cancel: () => void;
  /** The expedition started: the base is saved, play the run. */
  started: (run: RunState) => void;
  runSeed: () => string;
  /** Dev preview: plan against this base, never save. */
  preview?: BaseState;
}

/** Prepare expedition (TASK 13e/13g): Squad -> Loadout -> Review -> Start. */
export function showProvision(host: ProvisionHost): void {
  let base = host.preview ?? loadBase().base;
  const prefs = loadSquadPrefs();
  const seed = host.runSeed();
  const options = squadOptions(base, seed, prefs.callsigns);
  const drafting = candidateCount(base) > 0;
  let chosen = drafting ? options.slice(0, Math.min(squadSizeCap(base), options.length)).map((s) => s.id) : options.map((s) => s.id);
  let plan: ExpeditionPlan = autoFill(base, options.filter((s) => chosen.includes(s.id)));
  let step = 0;
  let quickOpen = false;

  const render = (keep = true) => {
    const P = t.base.provision;
    const root = el('div', 'main-menu shelter');
    const box = el('div', 'menu-box shelter-box');
    box.append(topBar({ title: P.title, base, storage: (f) => openStorage({ base: () => base, dispatch: () => false }, f) }), flowStepper(step === 0 ? 'squad' : 'loadout', (to) => go(to === 'squad' ? 0 : 1)));
    const s = provisionSummary(base, plan);
    if (step === 0) squadStep(box);
    if (step === 1) loadoutStep(box);
    const summary = el('div', 'shelter-summary');
    summary.append(el('strong', 'num', s.loadText), el('span', 'num', s.freeText), el('span', 'num', s.medkitsText), el('span', 'num', s.rationsText));
    box.append(summary);
    const ready = buildReadiness(prepareInput(base, plan));
    // Readiness (TASK 15f) covers overload, medic and rations; other plan errors (stock, items, spare cap) stay as lines.
    for (const e of s.errors.filter((x) => x !== t.base.provision.errors.overloaded)) box.append(el('p', 'run-warning', e));
    if (step === 1) box.append(sectionTitle(t.inv.ready.title), readinessList(ready, fixTo));
    const nav = el('div', 'ui-actions shelter-nav');
    nav.append(uiButton({ label: step === 0 ? P.cancel : P.back, onPress: () => (step === 0 ? host.cancel() : go(step - 1)) }).el);
    if (step < 1) nav.append(uiButton({ label: P.next, variant: 'primary', disabled: plan.soldiers.length === 0, onPress: () => go(step + 1) }).el);
    else nav.append(uiButton({ label: P.start, variant: 'primary', disabled: !s.canStart, onPress: start }).el);
    box.append(nav);
    root.append(box);
    replaceKeepingScroll(host.root, root, keep);
  };
  const go = (n: number) => {
    step = n;
    render(false);
  };
  const fixTo = (target: FixTarget) => {
    if (target === 'squad') return go(0);
    if (target === 'shelter' || target === 'storage') return host.cancel();
    if (step !== 1) go(1);
    openPrepGear({ base: () => base, setBase: (b) => { base = b; if (!host.preview) saveBase(b); }, plan: () => plan, setPlan }, 0);
  };
  const setPlan = (p: ExpeditionPlan) => {
    plan = p;
    render();
  };

  function squadStep(box: HTMLElement): void {
    const P = t.base.provision;
    box.append(sectionTitle(P.squadTitle));
    const cap = squadSizeCap(base);
    if (!drafting) box.append(el('p', 'muted', P.starter));
    else box.append(el('p', 'muted', P.pick(cap, chosen.length)));
    const list = el('div', 'shelter-grid');
    for (const s of options) {
      const on = chosen.includes(s.id);
      const c = card('shelter-option', on ? 'selected' : 'default');
      c.append(el('strong', '', `${s.callsign} · ${t.roles[s.role].name}`), el('span', 'muted', s.name), chip(P.capacity(soldierCapacity(s)), 'weight'));
      if (drafting) {
        c.append(
          uiButton({
            label: on ? P.taken : P.take,
            pressed: on,
            description: s.name,
            disabled: !on && chosen.length >= cap,
            onPress: () => {
              chosen = on ? chosen.filter((id) => id !== s.id) : [...chosen, s.id];
              plan = autoFill(base, options.filter((o) => chosen.includes(o.id)));
              render();
            },
          }).el,
        );
      }
      list.append(c);
    }
    box.append(list);
  }

  function loadoutStep(box: HTMLElement): void {
    const P = t.base.provision;
    box.append(sectionTitle(P.loadoutTitle));
    const tools = el('div', 'ui-actions');
    tools.append(
      uiButton({ label: P.autoFill, onPress: () => setPlan(autoFill(base, plan.soldiers)) }).el,
      uiButton({
        label: P.sameAsLast,
        disabled: !base.lastLoadout,
        onPress: () => {
          const p = fromLastLoadout(base, plan.soldiers);
          if (p) setPlan(p);
          else toast(P.sameUnavailable);
        },
      }).el,
    );
    box.append(tools);
    const sum = provisionSummary(base, plan);
    const gearHost = {
      base: () => base,
      setBase: (b: BaseState) => {
        base = b;
        if (!host.preview) saveBase(b);
      },
      plan: () => plan,
      setPlan,
    };
    const quick = el('details', 'shelter-quick');
    quick.append(el('summary', '', t.inv.gear.quick));
    plan.soldiers.forEach((s, i) => {
      const row = sum.soldiers[i];
      const c = card('shelter-option');
      c.append(el('strong', '', `${s.callsign} · ${row.role}`), loadBar(row.kg, row.cap, row.level, row.levelLabel));
      const worn = [s.equipment.armor, ...s.equipment.utility].filter(Boolean).map((id) => t.soldier.items[id!][0]);
      c.append(uiButton({ label: t.inv.gear.open, icon: 'soldier', state: worn.length > 0 ? worn.join(', ') : t.soldier.sheet.empty, onPress: () => openPrepGear(gearHost, i) }).el);
      box.append(c);
      const q = card('shelter-option');
      q.append(el('strong', '', s.callsign), stepperRow(P.spareMags, plan.spareMags[i] ?? 0, 0, getWeapon(weaponOf(s)).spareMagazines, (v) => setPlan({ ...plan, spareMags: plan.spareMags.map((m, j) => (j === i ? v : m)) })));
      q.append(uiButton({ label: P.gear, onPress: () => openPlanGear(base, plan, i, setPlan) }).el);
      quick.append(q);
    });
    quick.append(sectionTitle(P.packTitle));
    const pack = card('shelter-option');
    pack.append(stepperRow(P.medkits, plan.pack.medkit ?? 0, 0, base.stock.medkit, (v) => setPlan({ ...plan, pack: { ...plan.pack, medkit: v } })));
    const classes = [...new Set(plan.soldiers.map((s: SoldierState) => weaponOf(s)))] as WeaponId[];
    for (const w of (Object.keys(WEAPONS) as WeaponId[]).filter((x) => classes.includes(x))) {
      const id = ammoResource(w);
      pack.append(stepperRow(P.extraMags(t.soldier.items[w][0]), plan.pack[id] ?? 0, 0, base.stock[id], (v) => setPlan({ ...plan, pack: { ...plan.pack, [id]: v } })));
    }
    quick.open = quickOpen;
    quick.addEventListener('toggle', () => (quickOpen = quick.open));
    quick.append(pack);
    box.append(quick);
    takesList(box);
  }

  /** What the expedition takes from the stock (the old Review step, folded into Loadout in TASK 15a). */
  function takesList(box: HTMLElement): void {
    const P = t.base.provision;
    const s = provisionSummary(base, plan);
    const d = el('details', 'shelter-takes-box');
    d.append(el('summary', '', P.takes));
    const list = el('ul', 'shelter-takes');
    for (const x of s.takes) list.append(el('li', 'num', `${x.amount} ${t.resources[x.id].short}`));
    d.append(list);
    box.append(d);
  }

  function start(): void {
    const res = startExpedition(base, plan, seed, prefs.callsigns, prefs.squad);
    if (!res || host.preview) return;
    saveBase(res.base);
    host.started(res.run);
  }

  render(false);
  const picked = takePendingPick();
  if (picked) {
    go(1);
    const i = Math.max(0, plan.soldiers.findIndex((x) => slotsFor(x, picked).length > 0));
    openPrepGear({ base: () => base, setBase: (b) => { base = b; if (!host.preview) saveBase(b); }, plan: () => plan, setPlan }, i, picked);
  }
}

/** Label with − value + (44 px targets). */
function stepperRow(label: string, value: number, min: number, max: number, set: (v: number) => void): HTMLElement {
  const row = el('div', 'shelter-stepper');
  row.append(
    el('span', '', label),
    uiButton({ label: '−', description: label, disabled: value <= min, onPress: () => set(value - 1) }).el,
    el('span', 'num shelter-stepper__value', String(value)),
    uiButton({ label: '+', description: label, disabled: value >= max, onPress: () => set(value + 1) }).el,
  );
  return row;
}

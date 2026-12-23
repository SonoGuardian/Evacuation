import { t } from '../../i18n/en';
import { uiButton } from '../components/button';
import { openSheet } from '../components/sheet';
import { clampAmount, splitAmounts } from './transfer';

/** "Move how many?" sheet for stacks (TASK 15c): 1 / Half / All plus a stepper, then confirm. */
export function askAmount(name: string, max: number, done: (n: number) => void): void {
  const body = document.createElement('div');
  body.className = 'inv-move';
  let n = max;
  const split = splitAmounts(max);
  const out = document.createElement('output');
  out.className = 'inv-move__n';
  const confirm = uiButton({ label: t.inv.moveN.confirm(n), variant: 'primary', onPress: () => { sheet.close(); done(n); } });
  const set = (v: number) => {
    n = clampAmount(v, max);
    out.textContent = String(n);
    confirm.setLabel(t.inv.moveN.confirm(n));
  };
  const quick = document.createElement('div');
  quick.className = 'ui-actions';
  for (const [label, v] of [[t.inv.moveN.one, split.one], [t.inv.moveN.half, split.half], [t.inv.moveN.all, split.all]] as const) {
    quick.append(uiButton({ label, variant: 'secondary', onPress: () => set(v) }).el);
  }
  const step = document.createElement('div');
  step.className = 'inv-move__step';
  step.setAttribute('aria-label', t.inv.moveN.amount);
  step.append(uiButton({ label: '−', variant: 'secondary', onPress: () => set(n - 1) }).el, out, uiButton({ label: '+', variant: 'secondary', onPress: () => set(n + 1) }).el);
  body.append(quick, step, confirm.el);
  set(n);
  const sheet = openSheet(t.inv.moveN.title(name), body);
}

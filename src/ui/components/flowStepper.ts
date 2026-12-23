import { t } from '../../i18n/en';
import { el } from '../dom';
import { type FlowStep, flowSteps } from '../viewmodels/flowVM';

/** Breadcrumb stepper (TASK 15a). Steps that can be reached are buttons (>= 44 px); state is text, not colour. */
export function flowStepper(current: FlowStep, go: (step: FlowStep) => void): HTMLElement {
  const F = t.flow;
  const nav = el('nav', 'flow-steps');
  nav.setAttribute('aria-label', F.stepsLabel);
  const ol = el('ol');
  flowSteps(current).forEach((s, i) => {
    const li = el('li', `flow-step is-${s.state}`);
    const label = `${i + 1}. ${F.steps[s.id]}`;
    if (s.canGo) {
      const b = el('button', 'flow-step__btn', label);
      b.type = 'button';
      b.addEventListener('click', () => go(s.id));
      li.append(b);
    } else li.append(el('span', 'flow-step__label', label));
    if (s.state === 'current') li.setAttribute('aria-current', 'step');
    li.append(el('span', 'visually-hidden', ` (${F.stepState[s.state]})`));
    ol.append(li);
  });
  nav.append(ol);
  return nav;
}

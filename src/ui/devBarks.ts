import { BARKS, type BarkKind } from '../data/barks';
import { t } from '../i18n/en';
import type { ViewRequests } from '../input/viewRequests';
import { el } from './dom';

/** How many made-up bark events "Spam events" fires at once (tests the caps). */
const SPAM_COUNT = 8;

/** Dev tools for barks (TASK 12f): pick a kind for the selected soldier, or flood the rules. */
export function devBarkControls(view: ViewRequests): HTMLElement {
  const box = el('div', 'dev-barks');
  const pick = el('select', 'dev-select');
  pick.setAttribute('aria-label', t.dev.barkKind);
  for (const kind of Object.keys(BARKS) as BarkKind[]) {
    const o = el('option', '', kind);
    o.value = kind;
    pick.append(o);
  }
  const fire = el('button', 'dev-item', t.dev.triggerBark);
  fire.type = 'button';
  fire.addEventListener('click', () => {
    view.devBark = pick.value as BarkKind;
  });
  const spam = el('button', 'dev-item', t.dev.spamEvents(SPAM_COUNT));
  spam.type = 'button';
  spam.addEventListener('click', () => {
    view.devSpam = SPAM_COUNT;
  });
  box.append(pick, fire, spam);
  return box;
}

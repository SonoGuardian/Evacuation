export interface TabDef {
  id: string;
  label: string;
  render: () => HTMLElement;
}

/** Accessible tab strip; panels are rendered lazily on selection. */
export function tabs(defs: readonly TabDef[], initial = defs[0]?.id): HTMLElement {
  const root = document.createElement('div');
  root.className = 'ui-tabs';
  const list = document.createElement('div');
  list.className = 'ui-tabs__list';
  list.setAttribute('role', 'tablist');
  const panel = document.createElement('div');
  panel.className = 'ui-tabs__panel';
  panel.setAttribute('role', 'tabpanel');
  const buttons = defs.map((d) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ui-tabs__tab';
    b.setAttribute('role', 'tab');
    b.textContent = d.label;
    b.addEventListener('click', () => select(d.id));
    b.addEventListener('keydown', (e) => {
      const i = defs.indexOf(d);
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      const next = defs[(i + step + defs.length) % defs.length];
      select(next.id);
      buttons[defs.indexOf(next)].focus();
    });
    return b;
  });
  function select(id: string): void {
    defs.forEach((d, i) => {
      const on = d.id === id;
      buttons[i].setAttribute('aria-selected', String(on));
      buttons[i].tabIndex = on ? 0 : -1;
      if (on) panel.replaceChildren(d.render());
    });
  }
  list.append(...buttons);
  root.append(list, panel);
  if (initial) select(initial);
  return root;
}

/** Tiny DOM helper for the HUD. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** A button that never keeps keyboard focus (so Space always means pause, not "click again"). */
export function button(className: string, text: string, onPress: () => void): HTMLButtonElement {
  const b = el('button', `hud-btn ${className}`, text);
  b.type = 'button';
  b.addEventListener('pointerdown', (e) => e.preventDefault()); // keep focus off the button
  b.addEventListener('click', () => {
    onPress();
    b.blur();
  });
  return b;
}

export function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

export function cssColor(rgb: number): string {
  return `#${rgb.toString(16).padStart(6, '0')}`;
}

/**
 * Recolour by mask (TASK 10d): a grey mask sheet with the same layout as the sprite sheet marks regions
 * by channel (R = skin, G = uniform, B = accent). Each marked pixel keeps the sprite's lightness and
 * takes the look's colour, so one sheet yields a different soldier per look. Pure: works on RGBA arrays.
 */
export function recolorPixels(sprite: Uint8ClampedArray, mask: Uint8ClampedArray, colors: { skin: number; uniform: number; accent: number }): void {
  const targets = [colors.skin, colors.uniform, colors.accent];
  for (let i = 0; i < sprite.length; i += 4) {
    if (sprite[i + 3] === 0) continue;
    const ws = [mask[i] / 255, mask[i + 1] / 255, mask[i + 2] / 255];
    const total = ws[0] + ws[1] + ws[2];
    if (total === 0) continue;
    // Lightness of the source pixel relative to mid grey, so shading survives the recolour.
    const lum = (0.299 * sprite[i] + 0.587 * sprite[i + 1] + 0.114 * sprite[i + 2]) / 128;
    let r = 0;
    let g = 0;
    let b = 0;
    for (let k = 0; k < 3; k++) {
      const c = targets[k];
      r += ((c >> 16) & 255) * ws[k];
      g += ((c >> 8) & 255) * ws[k];
      b += (c & 255) * ws[k];
    }
    const blend = Math.min(1, total);
    sprite[i] = Math.min(255, sprite[i] * (1 - blend) + (r / total) * lum * blend);
    sprite[i + 1] = Math.min(255, sprite[i + 1] * (1 - blend) + (g / total) * lum * blend);
    sprite[i + 2] = Math.min(255, sprite[i + 2] * (1 - blend) + (b / total) * lum * blend);
  }
}

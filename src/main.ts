import { App } from './app';
import { t } from './i18n/en';
import { DEV_TOOLS } from './data/dev';
import { renderPreview } from './ui/dev/preview';
import { applyUiSettings } from './ui/settings';
import { activePack } from './data/art';
import { setLoadedPack } from './render/art/active';
import { logCoverage } from './render/art/coverage';
import { loadArtPack } from './render/art/loader';

document.title = t.title;
const hud = document.getElementById('hud');
const menu = document.getElementById('menu');
applyUiSettings();
const params = new URLSearchParams(window.location.search);
// Dev preview route (?screen=&fixture=): one screen with fixture data, no game.
const preview = DEV_TOOLS.enabled && params.has('screen') && menu !== null && renderPreview(menu, params);
const bootStart = performance.now();
if (hud && menu && !preview) {
  // Minimal loading state while the active art pack's sheets load (instant with procedural art).
  const loading = document.createElement('p');
  loading.className = 'boot-loading';
  loading.textContent = t.loading;
  menu.replaceChildren(loading);
  void loadArtPack().then((pack) => {
    setLoadedPack(pack);
    if (import.meta.env.DEV) logCoverage(activePack());
    menu.replaceChildren();
    new App(hud, menu).boot();
    if (import.meta.env.DEV) console.info(`[boot] ${Math.round(performance.now() - bootStart)} ms to menu`);
  });
}

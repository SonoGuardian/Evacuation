import { installHoldHelp } from './ui/components/tooltip';
import { App } from './app';
import { t } from './i18n/en';
import { DEV_TOOLS } from './data/dev';
import { renderPreview } from './ui/dev/preview';
import { applyShelterViewFixture } from './ui/dev/shelterViewFixtures';
import { applyUiSettings } from './ui/settings';
import { loadSquadPrefs } from './ui/squadPrefs';
import { applySquadTheme } from './ui/squadTheme';
import { activePack } from './data/art';
import { setLoadedPack, setLoadedUnitSheets } from './render/art/active';
import { logCoverage } from './render/art/coverage';
import { loadArtPack, loadUnitSheets } from './render/art/loader';
import { loadShelterArt } from './render/shelter/shelterArt';

document.title = t.title;
const hud = document.getElementById('hud');
const menu = document.getElementById('menu');
applyUiSettings();
installHoldHelp();
applySquadTheme(loadSquadPrefs().squad.colorId);
const params = new URLSearchParams(window.location.search);
// Dev check (TASK 9g): ?grayscale=1 shows the whole game in greys, to test that shapes, not colours, carry meaning.
if (params.get('grayscale') === '1') document.documentElement.style.filter = 'grayscale(1)';
// Dev preview route (?screen=&fixture=): one screen with fixture data, no game.
// Shelter view fixtures (TASK 14h): boot the real game straight into the shelter with an in-memory base.
const shelterFixture = DEV_TOOLS.enabled && params.get('screen') === 'shelter' && applyShelterViewFixture(params.get('fixture'));
const preview = !shelterFixture && DEV_TOOLS.enabled && params.has('screen') && menu !== null && renderPreview(menu, params);
const bootStart = performance.now();
if (hud && menu && !preview) {
  // Minimal loading state while the active art pack's sheets load (instant with procedural art).
  const loading = document.createElement('p');
  loading.className = 'boot-loading';
  loading.textContent = t.loading;
  menu.replaceChildren(loading);
  void Promise.all([loadArtPack(), loadUnitSheets(), loadShelterArt()]).then(([pack, unitSheets]) => {
    setLoadedPack(pack);
    setLoadedUnitSheets(unitSheets);
    if (import.meta.env.DEV) logCoverage(activePack());
    menu.replaceChildren();
    const app = new App(hud, menu);
    if (shelterFixture) app.showShelter();
    else app.boot();
    if (import.meta.env.DEV) console.info(`[boot] ${Math.round(performance.now() - bootStart)} ms to menu`);
  });
}

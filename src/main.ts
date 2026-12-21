import { App } from './app';
import { t } from './i18n/en';
import { DEV_TOOLS } from './data/dev';
import { renderPreview } from './ui/dev/preview';

document.title = t.title;
const hud = document.getElementById('hud');
const menu = document.getElementById('menu');
const params = new URLSearchParams(window.location.search);
// Dev preview route (?screen=&fixture=): one screen with fixture data, no game.
const preview = DEV_TOOLS.enabled && params.has('screen') && menu !== null && renderPreview(menu, params);
if (hud && menu && !preview) new App(hud, menu).boot();

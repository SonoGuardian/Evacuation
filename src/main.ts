import { App } from './app';
import { t } from './i18n/en';

document.title = t.title;
const hud = document.getElementById('hud');
const menu = document.getElementById('menu');
if (hud && menu) new App(hud, menu).boot();

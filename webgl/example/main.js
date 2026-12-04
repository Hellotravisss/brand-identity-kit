// Example brand: one mark + two ornaments (placeholder shapes and colours — swap in your vectors).
import { loadSVG } from '../src/svgshapes.js';
import { layeredLoop, sliceReveal } from '../src/scenes.js';
import { mount, filmHarness } from '../src/runtime.js';

const BASE = (document.currentScript && document.currentScript.dataset.assets) || 'assets/';
const BG = { light: '#F7F3EC', dark: '#14171C' };
let A = null;
const ready = Promise.all(['mark', 'cloud', 'flower'].map(n => loadSVG(BASE + n + '.svg'))).then(([mark, cloud, flower]) => (A = { mark, cloud, flower }));

function make(name, theme = 'light') {
  const one = theme === 'dark' ? () => '#F2CC8F' : null;          // one-colour mark on dark grounds
  if (name === 'loop') return layeredLoop([
    { svg: A.cloud, width: 1.8, x: -4.6, y: 2.0, z: -4.5, phase: 0.3 },
    { svg: A.cloud, width: 2.6, x: 4.2, y: -1.9, z: -1.2, phase: 2.4 },
    { svg: A.mark, width: 2.4, x: -1.2, y: 0.3, z: 0, phase: 0, depth: 0.06, override: one },
    { svg: A.flower, width: 0.7, x: 2.4, y: 1.1, z: 0.8, phase: 1.1 },
    { svg: A.flower, width: 0.5, x: -3.6, y: -2.0, z: 1.6, phase: 4.2 },
  ], { background: BG[theme], dur: 10 });
  if (name === 'reveal') return sliceReveal(A.mark, { background: BG[theme], override: one, offsetY: 0.2,
    extras: [{ svg: A.cloud, x: 0, y: -1.7, width: 1.6, z: -2 }] });
  throw new Error('unknown scene ' + name);
}

window.BrandGL = { ready, async mount(canvas, { scene = 'loop', theme = 'light', interactive = true } = {}) { await ready; return mount(canvas, make(scene, theme), { interactive }); } };
const fc = document.getElementById('film');
if (fc) filmHarness(fc, ['loop', 'reveal'], make, ready);

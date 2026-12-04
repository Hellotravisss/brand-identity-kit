// Live page + film harness for scenes that are pure functions of time.
// A scene factory returns { scene, camera, update(t, aspect, px, py), dur, loop }.
import * as THREE from 'three';

export function renderer(canvas, keepBuffer = false) {
  // keepBuffer (preserveDrawingBuffer) is required for the film: toDataURL after render reads a blank canvas without it
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: keepBuffer });
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NoToneMapping;   // unlit + no tone mapping = spec colours
  r.localClippingEnabled = true;
  return r;
}

// Live: pointer parallax, pauses off-screen, honours prefers-reduced-motion (draws the final frame of a
// one-shot, or frame 0 of a loop). Returns { replay, dispose }.
export function mount(canvas, sc, { interactive = true } = {}) {
  const r = renderer(canvas);
  let aspect = 16 / 9, px = 0, py = 0, tx = 0, ty = 0, visible = true, t0 = performance.now(), raf = 0;
  const size = () => { const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(w, h, false); aspect = w / h; };
  size(); const ro = new ResizeObserver(size); ro.observe(canvas);
  const move = e => { const b = canvas.getBoundingClientRect(); tx = ((e.clientX - b.left) / b.width - 0.5) * 2; ty = -((e.clientY - b.top) / b.height - 0.5) * 2; };
  if (interactive) addEventListener('pointermove', move);
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; }); io.observe(canvas);
  const draw = t => { sc.update(t, aspect, px, py); r.render(sc.scene, sc.camera); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) draw(sc.loop ? 0 : sc.dur);
  else {
    const loop = () => {
      raf = requestAnimationFrame(loop); if (!visible) return;
      px += (tx - px) * 0.05; py += (ty - py) * 0.05;
      const t = (performance.now() - t0) / 1000;
      draw(sc.loop ? t % sc.dur : Math.min(t, sc.dur));
    };
    loop();
  }
  return {
    replay() { t0 = performance.now(); },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener('pointermove', move); r.dispose(); },
  };
}

// Film contract used by film.mjs. make(name, theme) -> scene factory result.
export function filmHarness(canvas, names, make, ready) {
  let r = null, aspect = 16 / 9; const cache = {};
  const get = (name, theme) => cache[name + theme] || (cache[name + theme] = make(name, theme));
  window.__film = {
    ready: ready.then(() => { r = renderer(canvas, true); return true; }),
    info(name) { const s = get(name, 'light'); return { dur: s.dur, loop: s.loop }; },
    size(w, h, dpr) { r.setPixelRatio(dpr); r.setSize(w, h, false); aspect = w / h; },
    render(name, t, theme) { const s = get(name, theme); s.update(t, aspect); r.render(s.scene, s.camera); },
    names,
  };
}

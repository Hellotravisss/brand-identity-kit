// Two scene patterns that worked for a brand built from a mark + ornament motifs.
// Both are pure functions of time t, so the same code drives the live page and a frame-exact film.
import * as THREE from 'three';
import { buildMotif } from './svgshapes.js';

const deg = THREE.MathUtils.degToRad;

export function orbit(cam, yaw, pitch, dist, ty = 0) {
  cam.position.set(dist * Math.sin(yaw) * Math.cos(pitch), ty + dist * Math.sin(pitch), dist * Math.cos(yaw) * Math.cos(pitch));
  cam.lookAt(0, ty, 0);
}

// 1 · Layered loop ("paper-cut scene"): motifs on far / middle / near layers drift and sway; the camera
// sways a little and follows the pointer. Every period divides `dur`, so frame 0 == frame dur: a seamless loop.
// layers: [{ svg, width, x, y, z, phase, depth?, override? }]
export function layeredLoop(layers, { background = '#ffffff', dur = 10, fov = 30, dist = 10 } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(background);
  const items = layers.map(l => {
    const g = buildMotif(l.svg, { depth: l.depth ?? 0.035, override: l.override, keepSide: l.keepSide });
    g.scale.setScalar(l.width); g.position.set(l.x, l.y, l.z);
    g.userData = { ...g.userData, base: g.position.clone(), ph: l.phase ?? 0 };
    scene.add(g); return g;
  });
  const camera = new THREE.PerspectiveCamera(fov, 16 / 9, 0.1, 100);
  function update(t, aspect = 16 / 9, px = 0, py = 0) {
    const w = 2 * Math.PI * t / dur;
    for (const g of items) {
      const p = g.userData.ph, b = g.userData.base;
      g.position.set(b.x + 0.02 * Math.sin(2 * w + p), b.y + 0.045 * Math.sin(w + p), b.z);
      g.rotation.set(0, deg(6) * Math.sin(w + 1.3 * p), deg(1.2) * Math.sin(2 * w + p));
    }
    camera.aspect = aspect;
    const d = dist * Math.max(1, (16 / 9) / aspect * 0.85) * (1 + 0.03 * Math.cos(w));   // narrower frames back off
    orbit(camera, deg(4) * Math.sin(w) + px * deg(3), deg(1.5) * Math.sin(w + 1) + py * deg(3), d);
    camera.updateProjectionMatrix();
  }
  return { scene, camera, update, dur, loop: true };
}

// 2 · Slice reveal: the mark is cut into n horizontal bands placed at scattered depths. Each band is
// scaled by (D0 - z) / D0, so from the camera's end point (on +z at distance D0) all bands line up into
// the exact mark. The camera starts off-axis (bands look scattered) and eases to the front.
// Bands overlap by a hair (overlap) so no seam shows once aligned.
const ease = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

export function sliceReveal(svg, { n = 9, zs = [0.5, -3.2, 2.6, -1.4, 3.6, -4, 1.4, -2.3, 0], width = 3.2, offsetY = 0,
  D0 = 12, background = '#ffffff', override = null, dur = 8, start = 0.6, travel = 5.4, overlap = 0.006, extras = [] } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(background);
  const base = buildMotif(svg, { depth: 0.035, override });
  const H = width * base.userData.aspect, e = H * overlap;
  for (let i = 0; i < n; i++) {
    const z = zs[i % zs.length], s = (D0 - z) / D0;
    const ylo = (-H / 2 + H * i / n + offsetY - e) * s, yhi = (-H / 2 + H * (i + 1) / n + offsetY + e) * s;
    const planes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -ylo), new THREE.Plane(new THREE.Vector3(0, -1, 0), yhi)];
    const band = base.clone(true);
    band.traverse(o => { if (o.isMesh) o.material = o.material.map(m => { const c = m.clone(); c.clippingPlanes = planes; return c; }); });
    band.scale.setScalar(width * s); band.position.set(0, offsetY * s, z);
    scene.add(band);
  }
  // extras: [{ svg, x, y, width, z }] — placed with the same depth scaling, so they also land where drawn
  for (const x of extras) {
    const s = (D0 - x.z) / D0, g = buildMotif(x.svg, { depth: 0.035 });
    g.scale.setScalar(x.width * s); g.position.set(x.x * s, x.y * s, x.z); scene.add(g);
  }
  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 100);
  function update(t, aspect = 16 / 9, px = 0, py = 0) {
    const k = ease(Math.min(1, Math.max(0, (t - start) / travel)));
    camera.aspect = aspect;
    // The end point must be exactly (0, 0, D0) or the bands will not line up: never change the distance per aspect.
    orbit(camera, deg(58) * (1 - k) + px * deg(2) * k, deg(18) * (1 - k) + py * deg(2) * k, D0 * (1.25 - 0.25 * k));
    camera.updateProjectionMatrix();
  }
  return { scene, camera, update, dur, loop: false };
}

// Brand SVG -> extruded "paper-cut" 3D (reads as flat artwork, moves like objects in space).
// Front faces use the SVG's own fill with an unlit material, so on screen the colour equals the spec.
// Side walls are the same colour darkened; pass keepSide(hex) for colours whose edge should stay
// unchanged (e.g. a metallic gold that should read as a gilded paper edge).
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';

const cache = new Map();
const mats = new Map();

export function loadSVG(url) {
  if (!cache.has(url)) cache.set(url, fetch(url).then(r => r.text()).then(t => new SVGLoader().parse(t)));
  return cache.get(url);
}

function hexOf(path) {
  const f = path.userData && path.userData.style && path.userData.style.fill;
  if (f === 'none') return null;
  if (!f) return '#000000';
  return '#' + new THREE.Color().setStyle(f).getHexString();
}

export function materials(hex, { wall = 0.78, keepSide = () => false } = {}) {
  const key = hex + wall + keepSide(hex);
  if (!mats.has(key)) {
    const front = new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide });
    const side = new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide });
    if (!keepSide(hex)) side.color.multiplyScalar(wall);
    mats.set(key, [front, side]);
  }
  return mats.get(key);
}

// Returns a Group 1 unit wide, centred on the origin, y up. depth = extrusion relative to width.
// override(hex) recolours (e.g. one-colour mark on a dark ground); later paths sit slightly in front,
// which keeps the artwork's stacking order when the camera turns.
export function buildMotif(data, { depth = 0.03, override = null, wall, keepSide } = {}) {
  const items = [];
  const box = new THREE.Box2();
  for (const p of data.paths) {
    let hex = hexOf(p);
    if (!hex) continue;
    if (override) hex = override(hex);
    const shapes = SVGLoader.createShapes(p);
    for (const s of shapes) for (const pt of s.getPoints()) box.expandByPoint(pt);
    items.push({ hex, shapes });
  }
  const w = box.max.x - box.min.x, h = box.max.y - box.min.y;
  const cx = (box.min.x + box.max.x) / 2, cy = (box.min.y + box.max.y) / 2;
  const d = depth * w;
  const outer = new THREE.Group(), inner = new THREE.Group();
  items.forEach((it, i) => {
    const geo = new THREE.ExtrudeGeometry(it.shapes, { depth: d, bevelEnabled: false, curveSegments: 10 });
    const m = new THREE.Mesh(geo, materials(it.hex, { wall, keepSide }));
    m.position.z = i * d * 0.06;
    inner.add(m);
  });
  inner.scale.set(1 / w, -1 / w, 1 / w);    // SVG y points down -> flip
  inner.position.set(-cx / w, cy / w, 0);
  outer.add(inner);
  outer.userData.aspect = h / w;
  return outer;
}

/* 3D Chess — the wooden board and its pieces. Drawing only. Our own turned-wood set, not a copy of a sold one. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
export { THREE };
export const SQ = 1;
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
function tx(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function grain(x, X, Y, w, h, base, line, n) { x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.fillStyle = base; x.fillRect(X, Y, w, h); x.strokeStyle = line; for (let i = 0; i < n; i++) { x.globalAlpha = .05 + rnd() * .16; x.lineWidth = .6 + rnd() * 2; const a = X + rnd() * w, b = (rnd() - .5) * w * .3; x.beginPath(); x.moveTo(a, Y); x.bezierCurveTo(a + b, Y + h / 3, a - b, Y + h * .66, a + b * .4, Y + h); x.stroke(); } x.restore(); x.globalAlpha = 1; }

export function buildSet(scene) {
  scene.background = tx(16, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#20382f'); g.addColorStop(1, '#0c1813'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  scene.add(new THREE.HemisphereLight('#fff1dc', '#2d4a3d', 1.0));
  const lamp = new THREE.DirectionalLight('#ffe3b4', 2.25); lamp.position.set(-5, 10, 4); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); Object.assign(lamp.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 2, far: 22 }); lamp.shadow.bias = -.0006; lamp.shadow.normalBias = .02; scene.add(lamp);
  const fill = new THREE.DirectionalLight('#a9c8ff', .5); fill.position.set(6, 5, -6); scene.add(fill);
  // felt table
  const felt = new THREE.Mesh(new THREE.CircleGeometry(13, 64), new THREE.MeshStandardMaterial({ roughness: 1, map: tx(512, 512, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w / 2); g.addColorStop(0, '#2d5a49'); g.addColorStop(.6, '#1f4236'); g.addColorStop(1, '#10231c'); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.06)'; x.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); } }) }));
  felt.rotation.x = -Math.PI / 2; felt.position.y = -.56; felt.receiveShadow = true; scene.add(felt);
  // board
  const S = 1536, B = 9.24, U = S / B, E = (B - 8) / 2 * U;
  const top = tx(S, S, x => { grain(x, 0, 0, S, S, '#5a3218', '#2c1508', 120); x.strokeStyle = '#d3a95c'; x.lineWidth = 5; x.strokeRect(E - 10, E - 10, 8 * U + 20, 8 * U + 20);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const l = (r + c) % 2 === 0; grain(x, E + c * U, E + r * U, U + .5, U + .5, l ? '#e9cf9e' : '#7a4a2b', l ? '#b98a4e' : '#3a1f0c', 16); }
    x.fillStyle = '#e8c987'; x.font = `700 ${Math.round(U * .27)}px Georgia,serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i < 8; i++) { const f = 'abcdefgh'[i], n = String(8 - i), m = E + (i + .5) * U; x.fillText(f, m, S - E / 2 + 4); x.fillText(n, E / 2 - 3, m); x.save(); x.translate(m, E / 2 - 4); x.rotate(Math.PI); x.fillText(f, 0, 0); x.restore(); x.save(); x.translate(S - E / 2 + 3, m); x.rotate(Math.PI); x.fillText(n, 0, 0); x.restore(); } });
  const side = new THREE.MeshStandardMaterial({ color: '#4a2814', roughness: .5 }), face = new THREE.MeshStandardMaterial({ map: top, roughness: .48 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(B, .42, B), [side, side, face, side, side, side]); board.position.y = -.21; board.receiveShadow = board.castShadow = true; scene.add(board);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const f = new THREE.Mesh(new THREE.SphereGeometry(.2, 16, 10), new THREE.MeshStandardMaterial({ color: '#d3a95c', roughness: .3, metalness: .7 })); f.position.set(a * 4.3, -.45, b * 4.3); f.scale.y = .6; scene.add(f); }
  // marks on squares
  const flat = (geo, color, op, y) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.visible = false; scene.add(m); return m; };
  const sqG = new THREE.PlaneGeometry(SQ, SQ), last = [0, 1].map(() => flat(sqG, '#ffd34d', .38, .004)), sel = flat(sqG, '#6fe08a', .6, .006), check = flat(sqG, '#ff3b30', .6, .005);
  const dotG = new THREE.CircleGeometry(.17, 28), ringG = new THREE.RingGeometry(.385, .48, 40), dots = [], rings = [];
  const put = (m, q) => { m.position.x = (q & 7) - 3.5; m.position.z = 3.5 - (q >> 3); m.visible = true; };
  return { mark(o) { sel.visible = check.visible = false; last.forEach((m, i) => { m.visible = false; if (o.last) put(m, o.last[i]); }); if (o.sel >= 0) put(sel, o.sel); if (o.check >= 0) put(check, o.check);
    dots.concat(rings).forEach(m => { m.visible = false; }); let d = 0, r = 0; for (const [q, cap] of o.goes) { if (cap) put(rings[r] || (rings[r] = flat(ringG, '#ff5a3c', .95, .012)), q), r++; else put(dots[d] || (dots[d] = flat(dotG, '#2fae58', .92, .012)), q), d++; } } };
}

/* ---------- pieces, turned on a lathe ---------- */
const V = (...p) => p.map(([x, y]) => new THREE.Vector2(x, y));
const smooth = (pts, n) => new THREE.SplineCurve(pts).getPoints(n);
const BASE = r => [[0, 0], [r, 0], [r, .07], [r * .97, .11], [r * .86, .13], [r * .84, .17], [r * .7, .2]];
const lathe = pts => { const g = new THREE.LatheGeometry(pts, 36); g.computeVertexNormals(); return g; };
const G = {};
function shapes(k) {
  if (G[k]) return G[k]; const o = []; const ball = (r, y, sy) => { const g = new THREE.SphereGeometry(r, 24, 16); g.scale(1, sy || 1, 1); g.translate(0, y, 0); return g; }, disc = (r, y, h) => { const g = new THREE.CylinderGeometry(r * .92, r, h, 32); g.translate(0, y, 0); return g; };
  const stem = (r, y0, neck, y1, r1) => lathe([...V(...BASE(r)), ...smooth(V([r * .62, .22], [neck * 1.25, y0], [neck, (y0 + y1) / 2], [r1, y1]), 14), new THREE.Vector2(0, y1)]);
  if (k === 1) o.push(stem(.29, .34, .1, .56, .12), disc(.19, .57, .045), ball(.165, .71));
  if (k === 4) { o.push(stem(.33, .4, .19, .72, .22), disc(.27, .74, .06), lathe(V([0, .76], [.25, .76], [.27, .98], [.19, .98], [.18, .88], [0, .88]))); for (let i = 0; i < 6; i++) { const b = new THREE.BoxGeometry(.13, .1, .09), a = i / 6 * Math.PI * 2; b.translate(0, 1.01, .225); b.rotateY(a); o.push(b); } }
  if (k === 3) { o.push(stem(.32, .42, .11, .82, .13), disc(.21, .83, .05), disc(.165, .88, .04), ball(.175, 1.04, 1.28), ball(.055, 1.3)); }
  if (k === 5) { o.push(stem(.36, .46, .12, 1.04, .16), disc(.24, 1.05, .055), disc(.19, 1.1, .04), lathe(smooth(V([.13, 1.11], [.15, 1.2], [.26, 1.4]), 10).concat(V([.2, 1.4], [0, 1.33])))); for (let i = 0; i < 9; i++) { const b = new THREE.SphereGeometry(.045, 12, 8), a = i / 9 * Math.PI * 2; b.translate(Math.cos(a) * .225, 1.42, Math.sin(a) * .225); o.push(b); } o.push(ball(.13, 1.38, .8), ball(.06, 1.53)); }
  if (k === 6) { o.push(stem(.37, .48, .135, 1.12, .17), disc(.25, 1.13, .055), disc(.2, 1.18, .04), lathe(smooth(V([.14, 1.19], [.16, 1.3], [.24, 1.48]), 10).concat(V([.22, 1.52], [.12, 1.57], [0, 1.59])))); for (const [w, h, y] of [[.07, .26, 1.7], [.2, .07, 1.73]]) { const b = new THREE.BoxGeometry(w, h, .07); b.translate(0, y, 0); o.push(b); } }
  if (k === 2) { o.push(lathe([...V(...BASE(.33)), ...V([.24, .22], [.22, .27], [0, .3])]));
    const s = new THREE.Shape(); s.moveTo(-.2, .22); s.bezierCurveTo(-.27, .5, -.25, .8, -.08, 1.0); s.lineTo(-.075, 1.13); s.lineTo(.0, 1.04); s.bezierCurveTo(.1, 1.03, .16, .95, .2, .87); s.lineTo(.36, .7); s.bezierCurveTo(.4, .63, .36, .56, .29, .57); s.bezierCurveTo(.22, .59, .17, .63, .08, .61); s.bezierCurveTo(.05, .5, .22, .42, .22, .22); s.lineTo(-.2, .22);
    const g = new THREE.ExtrudeGeometry(s, { depth: .13, bevelEnabled: true, bevelThickness: .055, bevelSize: .035, bevelSegments: 4, curveSegments: 14 }); g.translate(0, 0, -.065); o.push(g);
    const mane = new THREE.TorusGeometry(.33, .045, 8, 18, 1.5); mane.rotateZ(2.2); mane.translate(.09, .66, 0); o.push(mane); }
  return G[k] = o;
}
const MAT = {}; function mats(w) { const n = w ? 'w' : 'b'; if (MAT[n]) return MAT[n];
  const map = tx(256, 256, x => { grain(x, 0, 0, 256, 256, w ? '#e6c388' : '#4a2917', w ? '#9c6a32' : '#1c0c04', 46); });
  return MAT[n] = { wood: new THREE.MeshStandardMaterial({ map, roughness: w ? .42 : .36, metalness: 0 }), eye: new THREE.MeshBasicMaterial({ color: w ? '#4a2a12' : '#e8c987' }) }; }
const hitG = {}; const TALL = [0, .88, 1.13, 1.34, 1.05, 1.58, 1.82], WID = [0, .29, .34, .32, .33, .36, .37];
export function makePiece(k, w) {
  const g = new THREE.Group(), m = mats(w); for (const s of shapes(k)) { const q = new THREE.Mesh(s, m.wood); q.castShadow = q.receiveShadow = true; g.add(q); }
  if (k === 2) { for (const z of [-.125, .125]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.03, 10, 8), m.eye); e.position.set(.12, .88, z); g.add(e); } g.rotation.y = w ? 1.05 : 1.05 - Math.PI; }
  if (k === 3) { const c = new THREE.Mesh(new THREE.BoxGeometry(.035, .2, .3), m.eye); c.position.set(0, 1.12, .1); c.rotation.x = .55; c.scale.set(1, 1, .5); g.add(c); if (!w) g.rotation.y = Math.PI; }
  if (!hitG[k]) hitG[k] = new THREE.CylinderGeometry(WID[k] * .8, WID[k], TALL[k], 10).translate(0, TALL[k] / 2, 0);
  const h = new THREE.Mesh(hitG[k], new THREE.MeshBasicMaterial({ visible: false })); g.add(h); g.userData.hit = h; return g;
}

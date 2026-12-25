/* Haunted House — the parlor you stand in the middle of, and the ghosts. Drawing only. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
export { THREE };
export const R = 9, H = 5.2, EYE = 1.6, SIDES = 8, WIDE = 2 * R * Math.tan(Math.PI / SIDES);
export const dir = a => [Math.sin(a), -Math.cos(a)];
/* how far the wall is when you look along a */
export const wallAt = a => { const s = Math.PI * 2 / SIDES, m = ((a + s / 2) % s + s) % s - s / 2; return R / Math.cos(m); };
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export function tx(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

/* ---------- wall paintings ---------- */
const TW = 1024, TH = 714;
function paper(x, hue) {
  const g = x.createLinearGradient(0, 0, 0, TH); g.addColorStop(0, hue[0]); g.addColorStop(1, hue[1]); x.fillStyle = g; x.fillRect(0, 0, TW, TH);
  x.fillStyle = hue[2]; x.globalAlpha = .5;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 13; c++) { const X = c * 84 + (r % 2 ? 42 : 0), Y = r * 72 + 30; x.beginPath(); x.moveTo(X, Y - 24); x.quadraticCurveTo(X + 20, Y - 6, X, Y + 20); x.quadraticCurveTo(X - 20, Y - 6, X, Y - 24); x.fill(); x.beginPath(); x.arc(X - 13, Y + 14, 5, 0, 7); x.arc(X + 13, Y + 14, 5, 0, 7); x.fill(); }
  x.globalAlpha = 1;
  x.fillStyle = '#3a2417'; x.fillRect(0, 524, TW, 190); x.fillStyle = '#57371f'; x.fillRect(0, 516, TW, 14); x.fillRect(0, 690, TW, 24);      // wood panels
  for (let i = 0; i < 8; i++) { x.fillStyle = '#472c1a'; x.fillRect(i * 128 + 16, 548, 96, 124); x.strokeStyle = '#6b4527'; x.lineWidth = 3; x.strokeRect(i * 128 + 16, 548, 96, 124); }
  x.fillStyle = '#57371f'; x.fillRect(0, 0, TW, 22); x.fillStyle = '#6b4527'; x.fillRect(0, 22, TW, 5);
  for (const e of [0, 1]) { const s = x.createLinearGradient(e ? TW : 0, 0, e ? TW - 150 : 150, 0); s.addColorStop(0, 'rgba(0,0,0,.55)'); s.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = s; x.fillRect(0, 0, TW, TH); }
}
function web(x, X, Y, sx) { x.strokeStyle = 'rgba(230,235,255,.4)'; x.lineWidth = 1.6; const n = 5; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + sx * Math.cos(a) * 130, Y + Math.sin(a) * 130); x.stroke(); }
  for (let k = 1; k < 5; k++) { x.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2, r = k * 27; const P = [X + sx * Math.cos(a) * r, Y + Math.sin(a) * r]; if (!i) x.moveTo(...P); else { const b = (i - .5) / n * Math.PI / 2; x.quadraticCurveTo(X + sx * Math.cos(b) * r * .86, Y + Math.sin(b) * r * .86, ...P); } } x.stroke(); } }
function frame(x, X, Y, w, h, inside) { x.fillStyle = '#1b0f08'; x.fillRect(X - 4, Y + 8, w + 20, h + 14); x.fillStyle = '#b98a3e'; x.fillRect(X - 14, Y - 14, w + 28, h + 28); x.fillStyle = '#7d5a22'; x.fillRect(X - 5, Y - 5, w + 10, h + 10); x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); inside(X, Y, w, h); x.restore(); }
function cat(x, X, Y, w, h, coat, bg) { x.fillStyle = bg; x.fillRect(X, Y, w, h); const cx = X + w / 2, cy = Y + h * .5, r = w * .27; x.fillStyle = coat; x.beginPath(); x.ellipse(cx, Y + h, r * 1.5, h * .36, 0, 0, 7); x.fill();
  x.beginPath(); x.moveTo(cx - r, cy - r * .2); x.lineTo(cx - r * .85, cy - r * 1.5); x.lineTo(cx - r * .1, cy - r * .85); x.lineTo(cx + r * .1, cy - r * .85); x.lineTo(cx + r * .85, cy - r * 1.5); x.lineTo(cx + r, cy - r * .2); x.fill(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
  for (const s of [-1, 1]) { x.fillStyle = '#ffe36b'; x.beginPath(); x.ellipse(cx + s * r * .4, cy - r * .1, r * .2, r * .26, 0, 0, 7); x.fill(); x.fillStyle = '#161016'; x.beginPath(); x.ellipse(cx + s * r * .4, cy - r * .1, r * .07, r * .22, 0, 0, 7); x.fill(); }
  x.fillStyle = '#f29aa3'; x.beginPath(); x.arc(cx, cy + r * .28, r * .09, 0, 7); x.fill(); x.fillStyle = '#e9e2d0'; x.fillRect(cx - r * .9, cy + r * .95, r * 1.8, r * .26); }
function moonWindow(x, tree) { const X = 332, Y = 90, w = 360, h = 400; x.fillStyle = '#6b4527'; x.fillRect(X - 22, Y - 22, w + 44, h + 40); const g = x.createLinearGradient(0, Y, 0, Y + h); g.addColorStop(0, '#142a5c'); g.addColorStop(1, '#4a6db0'); x.fillStyle = g; x.fillRect(X, Y, w, h);
  x.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { x.globalAlpha = .3 + rnd() * .6; x.fillRect(X + rnd() * w, Y + rnd() * h * .7, 2.4, 2.4); } x.globalAlpha = 1;
  if (!tree) { const m = x.createRadialGradient(X + 235, Y + 120, 20, X + 235, Y + 120, 130); m.addColorStop(0, 'rgba(255,246,210,.9)'); m.addColorStop(1, 'rgba(255,246,210,0)'); x.fillStyle = m; x.fillRect(X, Y, w, h); x.fillStyle = '#fff3c9'; x.beginPath(); x.arc(X + 235, Y + 120, 52, 0, 7); x.fill(); x.fillStyle = '#efdca0'; x.beginPath(); x.arc(X + 218, Y + 105, 10, 0, 7); x.arc(X + 250, Y + 138, 13, 0, 7); x.fill(); }
  x.fillStyle = '#14203f'; x.beginPath(); x.moveTo(X, Y + h); x.lineTo(X, Y + h - 90); x.quadraticCurveTo(X + w / 2, Y + h - 150, X + w, Y + h - 70); x.lineTo(X + w, Y + h); x.fill();
  if (tree) { x.strokeStyle = '#0c1329'; x.lineCap = 'round'; const br = (a, b, an, l, wd) => { if (l < 14) return; const c = a + Math.cos(an) * l, d = b + Math.sin(an) * l; x.lineWidth = wd; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); br(c, d, an - .35 - rnd() * .3, l * .72, wd * .68); br(c, d, an + .3 + rnd() * .35, l * .7, wd * .68); }; br(X + 120, Y + h, -1.45, 110, 26);
    x.fillStyle = '#ffe36b'; x.beginPath(); x.arc(X + 262, Y + 290, 8, 0, 7); x.arc(X + 288, Y + 290, 8, 0, 7); x.fill(); x.fillStyle = '#0c1329'; x.beginPath(); x.arc(X + 262, Y + 290, 3.5, 0, 7); x.arc(X + 288, Y + 290, 3.5, 0, 7); x.fill(); }
  x.fillStyle = '#6b4527'; x.fillRect(X + w / 2 - 7, Y, 14, h); x.fillRect(X, Y + h * .45, w, 12);
  for (const s of [0, 1]) { const g2 = x.createLinearGradient(s ? X + w : X - 60, 0, s ? X + w + 60 : X, 0); g2.addColorStop(0, '#5c1830'); g2.addColorStop(.5, '#8c2a4a'); g2.addColorStop(1, '#4a1226'); x.fillStyle = g2; x.beginPath(); if (s) { x.moveTo(X + w + 66, 60); x.lineTo(X + w - 70, 60); x.quadraticCurveTo(X + w - 20, 300, X + w + 16, 510); x.lineTo(X + w + 66, 510); } else { x.moveTo(X - 66, 60); x.lineTo(X + 70, 60); x.quadraticCurveTo(X + 20, 300, X - 16, 510); x.lineTo(X - 66, 510); } x.fill(); }
  x.fillStyle = '#b98a3e'; x.fillRect(X - 86, 50, w + 172, 12); }
const WALLS = [
  ['plum', (x) => { frame(x, 392, 60, 240, 170, (X, Y, w, h) => { const g = x.createLinearGradient(0, Y, 0, Y + h); g.addColorStop(0, '#2b3f6e'); g.addColorStop(1, '#c0834f'); x.fillStyle = g; x.fillRect(X, Y, w, h); x.fillStyle = '#18141f'; x.fillRect(X + 80, Y + 70, 84, 100); x.beginPath(); x.moveTo(X + 66, Y + 74); x.lineTo(X + 122, Y + 28); x.lineTo(X + 178, Y + 74); x.fill(); x.fillStyle = '#ffd35a'; x.fillRect(X + 96, Y + 92, 16, 20); x.fillRect(X + 132, Y + 92, 16, 20); }); web(x, 0, 27, 1); }],
  ['teal', x => moonWindow(x, false)],
  ['plum', x => { frame(x, 130, 130, 200, 260, (X, Y, w, h) => cat(x, X, Y, w, h, '#2c2734', '#7c4a3a')); frame(x, 420, 90, 200, 260, (X, Y, w, h) => cat(x, X, Y, w, h, '#d98a3d', '#2f5a56')); frame(x, 710, 130, 200, 260, (X, Y, w, h) => cat(x, X, Y, w, h, '#c9ccd6', '#4d3a6e')); }],
  ['teal', x => { frame(x, 130, 120, 180, 220, (X, Y, w, h) => { x.fillStyle = '#26324f'; x.fillRect(X, Y, w, h); x.fillStyle = '#e9e2d0'; x.beginPath(); x.ellipse(X + 90, Y + 100, 44, 54, 0, 0, 7); x.fill(); x.fillStyle = '#222'; x.beginPath(); x.arc(X + 74, Y + 96, 6, 0, 7); x.arc(X + 106, Y + 96, 6, 0, 7); x.fill(); x.fillStyle = '#222'; x.fillRect(X + 46, Y + 40, 88, 12); x.fillRect(X + 62, Y + 4, 56, 40); x.strokeStyle = '#5a3a22'; x.lineWidth = 7; x.beginPath(); x.moveTo(X + 66, Y + 124); x.quadraticCurveTo(X + 90, Y + 108, X + 114, Y + 124); x.stroke(); }); web(x, TW, 27, -1); }],
  ['plum', x => { x.fillStyle = '#6b4527'; x.fillRect(312, 92, 400, 622); for (const s of [0, 1]) { const X = 330 + s * 186; x.fillStyle = '#3f2614'; x.fillRect(X, 112, 178, 602); for (const [y, h] of [[136, 190], [350, 130], [504, 170]]) { x.fillStyle = '#4d301b'; x.fillRect(X + 22, y, 134, h); x.strokeStyle = '#80552f'; x.lineWidth = 4; x.strokeRect(X + 22, y, 134, h); } x.fillStyle = '#d9b25a'; x.beginPath(); x.arc(s ? X + 14 : X + 164, 440, 11, 0, 7); x.fill(); } x.fillStyle = '#d9b25a'; x.font = '700 34px Georgia,serif'; x.textAlign = 'center'; x.fillText('✦', 512, 74); }],
  ['teal', x => { x.fillStyle = '#2c1a0e'; x.fillRect(120, 70, 784, 644); x.fillStyle = '#57371f'; x.fillRect(120, 70, 784, 16); x.fillRect(120, 70, 18, 644); x.fillRect(886, 70, 18, 644); const cs = ['#8c2a3a', '#2f5a86', '#3a7a55', '#b98a3e', '#6a4a8c', '#a8552a', '#d8cfb8']; for (let r = 0; r < 5; r++) { const by = 196 + r * 124; let X = 146; while (X < 862) { const w = 14 + rnd() * 20, h = 70 + rnd() * 34; if (rnd() < .06) { X += 34; continue; } x.fillStyle = cs[Math.floor(rnd() * 7)]; x.fillRect(X, by - h, Math.min(w, 880 - X), h); x.fillStyle = 'rgba(255,225,150,.55)'; x.fillRect(X + 2, by - h * .78, Math.min(w, 880 - X) - 4, 4); X += w + 2; } x.fillStyle = '#57371f'; x.fillRect(120, by, 784, 14); } }],
  ['plum', x => moonWindow(x, true)],
  ['teal', x => { frame(x, 362, 70, 300, 190, (X, Y, w, h) => { const g = x.createLinearGradient(0, Y, 0, Y + h); g.addColorStop(0, '#273b63'); g.addColorStop(.6, '#6d86ad'); g.addColorStop(1, '#1d4a5c'); x.fillStyle = g; x.fillRect(X, Y, w, h); x.fillStyle = '#4a2c18'; x.beginPath(); x.moveTo(X + 80, Y + 130); x.lineTo(X + 220, Y + 130); x.lineTo(X + 196, Y + 164); x.lineTo(X + 100, Y + 164); x.fill(); x.fillRect(X + 146, Y + 36, 6, 96); x.fillStyle = '#efe6cf'; x.beginPath(); x.moveTo(X + 154, Y + 40); x.quadraticCurveTo(X + 214, Y + 80, X + 154, Y + 120); x.fill(); x.beginPath(); x.moveTo(X + 142, Y + 46); x.quadraticCurveTo(X + 96, Y + 84, X + 142, Y + 118); x.fill(); }); web(x, 0, 27, 1); }]
];
const PAPER = { plum: ['#4a2a5c', '#33204a', '#5f3a74'], teal: ['#1f4f58', '#173a48', '#2a6670'] };

export function buildRoom(scene) {
  const g = new THREE.Group(); scene.add(g); const fire = { list: [] };
  WALLS.forEach(([p, fn], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(WIDE + .02, H), new THREE.MeshLambertMaterial({ map: tx(TW, TH, x => { paper(x, PAPER[p]); fn(x); }) }));
    const a = i * Math.PI / 4, [sx, sz] = dir(a); m.position.set(sx * R, H / 2, sz * R); m.rotation.y = -a; g.add(m);
  });
  const wood = c => new THREE.MeshLambertMaterial({ color: c }), box = (w, h, d, c, x, y, z, par) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'string' ? wood(c) : c); b.position.set(x, y, z); (par || g).add(b); return b; };
  const at = (i, y = 0, back = 0) => { const q = new THREE.Group(), a = i * Math.PI / 4, [sx, sz] = dir(a); q.position.set(sx * (R - back), y, sz * (R - back)); q.rotation.y = -a; g.add(q); return q; };
  // floor and rug
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R * 1.09, 8, Math.PI / 8), new THREE.MeshLambertMaterial({ map: tx(1024, 1024, (x, w, h) => {
    x.fillStyle = '#4b2f1b'; x.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { x.fillStyle = ['#54351f', '#472c19', '#5b3a22'][i % 3]; x.fillRect(i * 40, 0, 38, h); x.fillStyle = 'rgba(0,0,0,.35)'; for (let k = 0; k < 3; k++) x.fillRect(i * 40, rnd() * h, 38, 3); }
    const ring = (r, c) => { x.fillStyle = c; x.beginPath(); x.arc(w / 2, h / 2, r, 0, 7); x.fill(); }; ring(290, '#d9b25a'); ring(280, '#6e1f38'); ring(236, '#d9b25a'); ring(230, '#8c2a4a'); ring(120, '#d9b25a'); ring(114, '#4a1a4e');
    x.fillStyle = '#d9b25a'; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; x.beginPath(); x.arc(w / 2 + Math.cos(a) * 176, h / 2 + Math.sin(a) * 176, i % 2 ? 10 : 18, 0, 7); x.fill(); } x.font = '150px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('☾', w / 2 + 6, h / 2 + 10); }) }));
  floor.rotation.x = -Math.PI / 2; g.add(floor);
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(R * 1.09, 8, Math.PI / 8), new THREE.MeshLambertMaterial({ color: '#2a1d2e' })); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; g.add(ceil);
  for (let i = 0; i < 4; i++) { const b = box(.28, .22, R * 2, '#3a2417', 0, H - .1, 0); b.rotation.y = i * Math.PI / 4; }
  // chandelier
  const ch = new THREE.Group(); ch.position.set(0, H - .9, 0); g.add(ch); { const t = new THREE.Mesh(new THREE.TorusGeometry(1.1, .05, 8, 32), wood('#b98a3e')); t.rotation.x = Math.PI / 2; ch.add(t); box(.05, .9, .05, '#b98a3e', 0, .45, 0, ch); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; box(.09, .22, .09, '#e9e2d0', Math.cos(a) * 1.1, .15, Math.sin(a) * 1.1, ch); } }
  // fireplace
  const f = at(0); box(3, 1.75, .7, '#6a6470', 0, .87, .35, f); box(3.5, .16, .95, '#6b4527', 0, 1.8, .42, f); box(3.4, .12, 1.3, '#57525e', 0, .06, .6, f); box(1.7, 1.15, .1, new THREE.MeshBasicMaterial({ color: '#140806' }), 0, .72, .68, f);
  const flame = tx(64, 96, (x, w, h) => { const q = x.createRadialGradient(w / 2, h * .72, 2, w / 2, h * .6, w * .62); q.addColorStop(0, '#fff6c9'); q.addColorStop(.35, '#ffb23d'); q.addColorStop(.7, 'rgba(240,80,20,.7)'); q.addColorStop(1, 'rgba(200,30,0,0)'); x.fillStyle = q; x.beginPath(); x.moveTo(w / 2, 0); x.quadraticCurveTo(w, h * .5, w * .86, h * .82); x.quadraticCurveTo(w / 2, h * 1.05, w * .14, h * .82); x.quadraticCurveTo(0, h * .5, w / 2, 0); x.fill(); });
  for (let i = 0; i < 5; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flame, blending: THREE.AdditiveBlending, depthWrite: false })); s.position.set((i - 2) * .27, .55, .86); s.userData = { b: .55 + (i === 2 ? .35 : i % 2 ? .18 : 0), o: i * 2.1 }; f.add(s); fire.list.push(s); }
  for (const [X, r] of [[-.3, .3], [.3, -.25], [0, .05]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 1.1, 8), wood('#3b2212')); l.rotation.z = Math.PI / 2 + r * .4; l.position.set(X * .5, .26, .84); f.add(l); }
  const pl = new THREE.PointLight('#ff9340', 14, 9, 1.6); pl.position.set(0, 1.1, -R + 1.7); g.add(pl); fire.light = pl;
  // the team's candles stand on the mantel
  const candles = []; for (let i = 0; i < 7; i++) { const X = (i - 3) * .45; box(.12, .3, .12, '#f2ead6', X, 2.03, .45, f); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flame, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.set(.18, .3, 1); s.position.set(X, 2.32, .46); f.add(s); candles.push(s); }
  // grandfather clock with real hands
  const c = at(3, 0, 0); box(1.1, 3.4, .6, '#4a2c18', .4, 1.7, .32, c); box(1.3, .2, .75, '#6b4527', .4, 3.42, .34, c); box(.7, 1.5, .06, '#1b0f08', .4, 1.5, .63, c);
  const face = new THREE.Mesh(new THREE.CircleGeometry(.4, 32), new THREE.MeshLambertMaterial({ emissive: '#4a432c', map: tx(256, 256, (x, w) => { x.fillStyle = '#f5ecd2'; x.fillRect(0, 0, w, w); x.fillStyle = '#2a1a10'; x.font = '700 34px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) { const a = i / 12 * 6.283; x.fillText(String(i), 128 + Math.sin(a) * 98, 128 - Math.cos(a) * 98); } }) })); face.position.set(.4, 2.82, .635); c.add(face);
  const hand = (l, w) => { const q = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(w, l, .02), new THREE.MeshBasicMaterial({ color: '#2a1a10' })); b.position.y = l / 2; q.add(b); q.position.set(.4, 2.82, .66); c.add(q); return q; }; const hh = hand(.2, .045), mh = hand(.31, .028);
  const pend = new THREE.Group(); pend.position.set(.4, 2.2, .69); { const b = box(.03, 1, .02, '#d9b25a', 0, -.5, 0, pend), d = new THREE.Mesh(new THREE.CircleGeometry(.14, 20), wood('#e8c468')); d.position.set(0, -1.02, .012); pend.add(d); } c.add(pend);
  // armchair under the ship painting, table with a pumpkin by the tree window
  const s = at(7, 0, 1.3); box(1.7, .5, 1.1, '#8c2a4a', 0, .55, 0, s); box(1.7, 1.4, .3, '#7a2340', 0, 1.1, -.5, s); for (const e of [-1, 1]) box(.28, .85, 1.1, '#7a2340', e * .9, .62, 0, s); s.rotation.y += .25;
  const t = at(6, 0, 1.1); { const top = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, .08, 24), wood('#6b4527')); top.position.y = .9; t.add(top); const leg = new THREE.Mesh(new THREE.CylinderGeometry(.08, .2, .9, 10), wood('#57371f')); leg.position.y = .45; t.add(leg); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI, b = new THREE.Mesh(new THREE.SphereGeometry(.34, 14, 10), wood('#e07b28')); b.scale.set(1, .82, .45); b.rotation.y = a; b.position.y = 1.2; t.add(b); } const st = new THREE.Mesh(new THREE.CylinderGeometry(.04, .06, .2, 6), wood('#4e7a35')); st.position.y = 1.55; t.add(st);
    const pf = new THREE.Mesh(new THREE.PlaneGeometry(.6, .45), new THREE.MeshBasicMaterial({ transparent: true, map: tx(128, 96, x => { x.fillStyle = '#ffd35a'; x.beginPath(); x.moveTo(24, 40); x.lineTo(40, 14); x.lineTo(54, 40); x.fill(); x.beginPath(); x.moveTo(74, 40); x.lineTo(88, 14); x.lineTo(104, 40); x.fill(); x.beginPath(); x.moveTo(18, 54); x.quadraticCurveTo(64, 104, 110, 54); x.quadraticCurveTo(64, 74, 18, 54); x.fill(); x.fillStyle = '#e07b28'; x.fillRect(54, 60, 12, 12); }) })); pf.position.set(0, 1.2, .43); t.add(pf); }
  return { fire, candles,
    clock(hour, frac) { hh.rotation.z = -(hour + frac) / 12 * 6.283; mh.rotation.z = -frac * 6.283; },
    tick(tm) { for (const q of fire.list) { const k = q.userData.b * (1 + Math.sin(tm * 9 + q.userData.o) * .12 + Math.sin(tm * 14 + q.userData.o * 2) * .07); q.scale.set(.42, k, 1); q.position.y = .28 + k / 2; } pl.intensity = 13 + Math.sin(tm * 11) * 1.5 + Math.sin(tm * 7.3) * 1.5; pend.rotation.z = Math.sin(tm * 3) * .16; ch.rotation.y = Math.sin(tm * .3) * .15; } };
}

/* ---------- ghosts ---------- */
const FACE = {};
function face(kind, scared) { const k = kind + scared; if (FACE[k]) return FACE[k]; return FACE[k] = tx(256, 256, x => {
  x.fillStyle = '#231a3a'; const e = (X, Y, a, b) => { x.beginPath(); x.ellipse(X, Y, a, b, 0, 0, 7); x.fill(); };
  if (scared) { for (const X of [84, 172]) { x.fillStyle = '#fff'; e(X, 100, 30, 34); x.fillStyle = '#231a3a'; e(X, 104, 13, 15); } e(128, 176, 18, 26); x.strokeStyle = '#231a3a'; x.lineWidth = 8; x.lineCap = 'round'; x.beginPath(); x.moveTo(56, 58); x.lineTo(88, 48); x.moveTo(200, 58); x.lineTo(168, 48); x.stroke(); return; }
  if (kind === 'big') { e(82, 104, 24, 30); e(174, 104, 24, 30); x.fillStyle = '#fff'; e(90, 94, 8, 10); e(182, 94, 8, 10); x.fillStyle = '#231a3a'; x.beginPath(); x.moveTo(66, 154); x.quadraticCurveTo(128, 236, 190, 154); x.closePath(); x.fill(); x.fillStyle = '#fff'; x.fillRect(100, 154, 18, 20); x.fillRect(138, 154, 18, 20); x.fillStyle = '#ff7f9a'; e(128, 202, 22, 10); }
  else if (kind === 'zip') { e(86, 110, 20, 26); e(170, 110, 20, 26); x.fillStyle = '#fff'; e(92, 100, 7, 9); e(176, 100, 7, 9); x.strokeStyle = '#231a3a'; x.lineWidth = 9; x.lineCap = 'round'; x.beginPath(); x.arc(128, 142, 34, .2, 2.94); x.stroke(); x.fillStyle = '#ff7f9a'; e(146, 176, 12, 14); }
  else { e(86, 104, 20, 28); e(170, 104, 20, 28); x.fillStyle = '#fff'; e(92, 94, 7, 9); e(176, 94, 7, 9); x.fillStyle = '#231a3a'; e(128, 166, 20, 24); x.fillStyle = 'rgba(255,120,160,.55)'; e(54, 146, 18, 11); e(202, 146, 18, 11); } }); }
const TINT = { boo: '#dfe9ff', zip: '#b9ffe0', sneak: '#d9c2ff', big: '#ffd9ee' };
let sheet = null, glowT = null;
function geo() { if (sheet) return sheet; const pts = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * .5, .35 + Math.cos(a) * .55)); } pts.push(new THREE.Vector2(.53, .05), new THREE.Vector2(.56, -.25), new THREE.Vector2(.62, -.55), new THREE.Vector2(.7, -.8));
  sheet = new THREE.LatheGeometry(pts, 40); const p = sheet.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = Math.max(0, (.1 - y) / .9), w = 1 + Math.sin(a * 7) * .16 * k; p.setX(i, p.getX(i) * w); p.setZ(i, p.getZ(i) * w); if (y < -.75) p.setY(i, y + Math.cos(a * 7) * .1); } sheet.computeVertexNormals(); return sheet; }
export function glow() { return glowT || (glowT = tx(128, 128, (x, w) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); })); }
const SIZE = { boo: 1, zip: .68, sneak: 1, big: 2, spark: .7 };
export function makeGhost(kind) {
  const g = new THREE.Group(), u = g.userData = { kind };
  if (kind === 'spark') {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .5, 18), new THREE.MeshLambertMaterial({ color: '#bfe9ff', transparent: true, opacity: .35, depthWrite: false })), lid = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .1, 18), new THREE.MeshLambertMaterial({ color: '#d9b25a' })); lid.position.y = .3; g.add(jar, lid);
    u.flies = []; for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#ffe86b', blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(.16); g.add(s); u.flies.push(s); }
    const h = u.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#ffd35a', blending: THREE.AdditiveBlending, depthWrite: false, opacity: .5 })); h.scale.setScalar(1.8); g.add(h);
  } else {
    const col = TINT[kind]; u.mat = new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: .32, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: true });
    u.body = new THREE.Mesh(geo(), u.mat); g.add(u.body);
    u.face = new THREE.Mesh(new THREE.PlaneGeometry(.72, .72), new THREE.MeshBasicMaterial({ map: face(kind, false), transparent: true, depthWrite: false })); u.face.position.set(0, .38, .56); u.face.renderOrder = 2; g.add(u.face);
    u.arms = [-1, 1].map(s => { const a = new THREE.Mesh(new THREE.SphereGeometry(.13, 12, 10), u.mat); a.scale.set(1, 1.5, 1); a.position.set(s * .6, .05, .22); g.add(a); return a; });
    u.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: col, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .25 })); u.halo.scale.setScalar(2.6); u.halo.position.z = -.5; g.add(u.halo);
    if (kind === 'big') { const hat = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: '#3b2a5c', emissive: '#1a1030' }), b = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .05, 24), m), t = new THREE.Mesh(new THREE.CylinderGeometry(.25, .27, .42, 24), m), r = new THREE.Mesh(new THREE.CylinderGeometry(.275, .28, .09, 24), new THREE.MeshLambertMaterial({ color: '#e63972', emissive: '#4a0f22' })); t.position.y = .23; r.position.y = .08; hat.add(b, t, r); hat.position.set(.06, .9, 0); hat.rotation.z = -.14; g.add(hat); }
  }
  return g;
}
export function poseGhost(g, o, tm) {        // o: { a, d, h, hp 0..1, lit, age }
  const u = g.userData, [sx, sz] = dir(o.a), inn = Math.min(1, o.age / .9), sc = SIZE[u.kind] * (.45 + .55 * inn);
  g.position.set(sx * o.d, o.h, sz * o.d); g.rotation.y = -o.a;
  if (u.kind === 'spark') { g.scale.setScalar(sc * (1 + (1 - o.hp) * .4)); u.flies.forEach((s, i) => s.position.set(Math.sin(tm * 3 + i * 2) * .13, Math.sin(tm * 4.3 + i * 1.7) * .17, Math.cos(tm * 3.4 + i) * .12)); u.halo.material.opacity = .4 + .5 * (1 - o.hp); g.rotation.z = Math.sin(tm * 2) * .15; return; }
  const sh = o.lit ? Math.sin(tm * 48) * .05 : 0; g.position.x += sh * Math.cos(o.a); g.position.z += sh * Math.sin(o.a);
  g.scale.set(sc * (.55 + .45 * o.hp), sc * (.6 + .4 * o.hp) * (1 + Math.sin(tm * 3 + g.id) * .04), sc * (.55 + .45 * o.hp)); g.rotation.z = Math.sin(tm * 1.7 + g.id) * .1;
  u.body.rotation.y = tm * .7 + g.id; const near = Math.max(0, 1 - (o.d - 1.3) / 4);
  const base = u.kind === 'sneak' ? (o.lit ? .85 : .1 + near * .25) : .72; u.vis = (u.vis === undefined ? base : u.vis + (base - u.vis) * .15); u.mat.opacity = u.vis * inn * (.35 + .65 * o.hp); u.mat.emissiveIntensity = (o.lit ? .75 : .26 + near * .2) * inn;
  u.face.material.opacity = Math.min(1, u.vis * 1.3) * inn; const m = face(u.kind, !!o.lit); if (u.face.material.map !== m) u.face.material.map = m; u.halo.material.opacity = (u.kind === 'sneak' && !o.lit ? .03 : .16) + (o.lit ? .3 : 0);
  u.arms.forEach((a, i) => { a.position.y = (o.lit ? .42 : .08) + Math.sin(tm * (o.lit ? 20 : 3) + i * 3) * .05; });
}
export function freeGhost(g) { g.traverse(o => { if (o.material && o.material !== undefined) o.material.dispose(); }); }

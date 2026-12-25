/* Clack & Roll — the wooden toy on the table: board, track, marbles, camera. Drawing only. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { at, walk, options, pieceLine, line, onLine, Y, DX, DZ, STEP } from './track.js';
import { R } from './sim.js';
export { THREE };
export const COLORS = ['#ef4136', '#2b7de9', '#ffc21a', '#2fae57', '#a04fe0', '#ff8420', '#ff6db3', '#19bfc4'];
export function tx(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- surfaces ---------- */
const grain = (base, dark, n) => tx(512, 512, x => { x.fillStyle = base; x.fillRect(0, 0, 512, 512); for (let i = 0; i < n; i++) { const y = rnd() * 512, a = 2 + rnd() * 7; x.strokeStyle = dark; x.globalAlpha = .05 + rnd() * .16; x.lineWidth = .6 + rnd() * 2.2; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(170, y + a, 340, y - a, 512, y); x.stroke(); } x.globalAlpha = 1; });
const trackTx = grain('#ffffff', '#8a5a24', 70); trackTx.wrapS = trackTx.wrapT = THREE.RepeatWrapping;
const WOOD = new THREE.Color('#f0c98c'), WOOD2 = new THREE.Color('#cf9a58');
const trackMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: trackTx, roughness: .5 });
const glowTx = tx(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });

/* the trough: a rounded groove in a wooden rail, its rims painted in the colour of whoever laid it */
const IN = [[-.25, .13], [-.19, .072], [-.1, .02], [0, 0], [.1, .02], [.19, .072], [.25, .13]], OUT = [[-.31, .13], [-.31, .03], [-.24, -.075], [0, -.075], [.24, -.075], [.31, .03], [.31, .13]];
function trough(P, o, color) {
  const rim = new THREE.Color(color), rim2 = rim.clone().multiplyScalar(.82), segs = [];
  for (let k = 0; k < 6; k++) segs.push([IN[k], IN[k + 1], WOOD, 1]); segs.push([IN[6], OUT[6], rim, 1]); for (let k = 6; k > 0; k--) segs.push([OUT[k], OUT[k - 1], k === 6 || k === 1 ? rim2 : WOOD2, 1]); segs.push([OUT[0], IN[0], rim, 1]);
  const pos = [], col = [], uv = [], idx = [], fr = P.map((q, i) => { const a = P[Math.max(0, i - 1)].p, b = P[Math.min(P.length - 1, i + 1)].p, t = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = V(...q.u), r = t.clone().cross(u).normalize(); u.copy(r).cross(t).normalize(); return { p: V(...q.p).sub(o), r, u }; });
  const put = (f, c, k, u, v) => { pos.push(f.p.x + f.r.x * c[0] + f.u.x * c[1], f.p.y + f.r.y * c[0] + f.u.y * c[1], f.p.z + f.r.z * c[0] + f.u.z * c[1]); col.push(k.r, k.g, k.b); uv.push(u, v); };
  let s = 0; const ss = P.map((q, i) => { if (i) s += Math.hypot(q.p[0] - P[i - 1].p[0], q.p[1] - P[i - 1].p[1], q.p[2] - P[i - 1].p[2]); return s; });
  segs.forEach(([a, b, c], k) => { const n = pos.length / 3; fr.forEach((f, i) => { put(f, a, c, ss[i] * .5, k * .09); put(f, b, c, ss[i] * .5, k * .09 + .09); }); for (let i = 0; i < fr.length - 1; i++) { const q = n + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } });
  for (const [f, flip] of [[fr[0], 0], [fr[fr.length - 1], 1]]) { const n = pos.length / 3; for (let k = 0; k < 7; k++) { put(f, IN[k], WOOD2, k * .1, 0); put(f, OUT[k], WOOD2, k * .1, .1); } for (let k = 0; k < 6; k++) { const q = n + k * 2; flip ? idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3) : idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, trackMat); m.castShadow = m.receiveShadow = true; m.position.copy(o); return m;
}
/* loops are two painted rails with wooden rungs, so the marble shows all the way round */
function rails(P, o, color) {
  const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color, roughness: .4 }), F = P.map((q, i) => { const a = P[Math.max(0, i - 1)].p, b = P[Math.min(P.length - 1, i + 1)].p, t = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = V(...q.u), r = t.clone().cross(u).normalize(); u.copy(r).cross(t).normalize(); return { p: V(...q.p), r, u }; });
  for (const s of [-1, 1]) g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(F.map(f => f.p.clone().addScaledVector(f.r, s * .2).addScaledVector(f.u, .035))), 90, .036, 8), mat));
  for (let i = 2; i < F.length - 1; i += 3) { const f = F[i], m = mesh(cylG, M.cream); m.position.copy(f.p).addScaledVector(f.u, -.012); m.scale.set(.02, .42, .02); m.quaternion.setFromUnitVectors(V(0, 1, 0), f.r); g.add(m); }
  return g;
}
const marbleTx = c => tx(256, 128, x => { const k = new THREE.Color(c), l = '#' + k.clone().lerp(new THREE.Color('#fff'), .55).getHexString(), d = '#' + k.clone().multiplyScalar(.5).getHexString(); x.fillStyle = c; x.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 3; i++) { x.fillStyle = [l, '#ffffff', d][i]; for (const s of [0, 128]) { const X = s + 14 + i * 34, w = [26, 12, 16][i]; x.beginPath(); x.moveTo(X, 6); x.bezierCurveTo(X + 60, 44, X - 34, 84, X + 22, 122); x.bezierCurveTo(X - 34 + w, 84, X + 60 + w, 44, X, 6); x.fill(); } } });
const ballGeo = new THREE.SphereGeometry(R, 28, 18);
export function makeMarble(color) { const m = new THREE.Mesh(ballGeo, new THREE.MeshPhysicalMaterial({ map: marbleTx(color), roughness: .12, clearcoat: 1, clearcoatRoughness: .05, emissive: color, emissiveIntensity: .08 })); m.castShadow = true; m.rotation.set(rnd() * 3, rnd() * 3, 0); return m; }
export function freeMarble(m) { m.material.map.dispose(); m.material.dispose(); if (m.parent) m.parent.remove(m); }

/* ---------- toys on the board ---------- */
const std = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: .55, ...o });
const M = { bell: std('#ffcb2e', { metalness: .1, roughness: .3, emissive: '#e09a00', emissiveIntensity: .5, side: THREE.DoubleSide }), post: std('#c98f4e'), gold: std('#ffc02e', { metalness: .55, roughness: .25, emissive: '#7a4a00', emissiveIntensity: .35 }), red: std('#ef4136'), blue: std('#2b7de9'), cream: std('#fff3da'), string: std('#fff3da', { transparent: true, opacity: .55 }), bowl: std('#fffdf6', { side: THREE.DoubleSide, roughness: .3, emissive: '#fff1d6', emissiveIntensity: .3 }), rim: std('#ef4136', { roughness: .35 }), water: std('#3aa8e8', { roughness: .15, metalness: .1 }) };
const mesh = (g, m, x, y, z, sh = true) => { const o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = sh; o.receiveShadow = true; return o; };
const boxG = new THREE.BoxGeometry(1, 1, 1), cylG = new THREE.CylinderGeometry(1, 1, 1, 14);
const letters = ['A', 'B', 'C', 'D', 'E', '1', '2', '3'], blockMats = new Map();
function blockMat(i) { if (!blockMats.has(i)) { const c = ['#ef4136', '#2b7de9', '#2fae57', '#ffc21a', '#a04fe0'][i % 5], l = letters[i % 8]; blockMats.set(i, new THREE.MeshStandardMaterial({ roughness: .6, map: tx(128, 128, x => { x.fillStyle = '#f3d3a0'; x.fillRect(0, 0, 128, 128); x.strokeStyle = c; x.lineWidth = 12; x.strokeRect(12, 12, 104, 104); x.fillStyle = c; x.font = '400 78px "Titan One",system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(l, 64, 70); }) })); } return blockMats.get(i); }
function bellToy() { const g = new THREE.Group(), pts = [[.02, .2], [.07, .19], [.1, .12], [.12, .03], [.17, -.03], [.18, -.06], [.15, -.06]].map(p => new THREE.Vector2(...p)); g.add(mesh(new THREE.LatheGeometry(pts, 20), M.bell), mesh(new THREE.SphereGeometry(.045, 10, 8), M.gold, 0, -.08, 0), mesh(new THREE.TorusGeometry(.035, .013, 6, 12), M.gold, 0, .22, 0)); return g; }

/* ---------- the whole table ---------- */
export function makeScene(canvas, calm) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = tx(16, 512, x => { const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#123a5a'); g.addColorStop(.5, '#1f6f86'); g.addColorStop(1, '#2f8f93'); x.fillStyle = g; x.fillRect(0, 0, 16, 512); });
  { const e = new THREE.Scene(); e.background = new THREE.Color('#6d86a0'); const p = (c, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); }; p('#ffffff', 5, 5, 3, 7, 3); p('#ffe2b0', 4, 6, -7, 3, 1); p('#ffffff', 2, 5, 6, 3, -4); const g = new THREE.PMREMGenerator(renderer); scene.environment = g.fromScene(e, .03).texture; scene.environmentIntensity = .55; g.dispose(); }
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 90);
  scene.add(new THREE.HemisphereLight('#dcefff', '#7a5a3a', 1.1)); const sun = new THREE.DirectionalLight('#fff0d2', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0006; sun.shadow.normalBias = .025; scene.add(sun, sun.target);
  const tableTx = tx(512, 512, x => { x.fillStyle = '#2c8794'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 4; i++) { x.fillStyle = ['#2f8c98', '#2a818f', '#318f9b', '#2b8491'][i]; x.fillRect(0, i * 128, 512, 126); x.fillStyle = 'rgba(8,50,64,.5)'; x.fillRect(0, i * 128 + 125, 512, 3); } for (let i = 0; i < 70; i++) { x.strokeStyle = i % 2 ? '#d7fff6' : '#0d4a58'; x.globalAlpha = .05; x.lineWidth = 1 + rnd() * 2; const y = rnd() * 512; x.beginPath(); x.moveTo(rnd() * 200, y); x.lineTo(240 + rnd() * 270, y + 2); x.stroke(); } x.globalAlpha = 1; });
  const table = mesh(new THREE.CircleGeometry(26, 48), new THREE.MeshStandardMaterial({ map: tableTx, roughness: .75 }), 0, -.3, 0, false); table.material.map.wrapS = table.material.map.wrapT = THREE.RepeatWrapping; table.material.map.repeat.set(9, 9); table.rotation.x = -Math.PI / 2; scene.add(table);
  const lights = new THREE.Group(); for (let i = 0; i < 34; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTx, color: ['#ffd27a', '#ffb0a0', '#a8ffe0', '#ffe9b0'][i % 4], transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending })); const a = -Math.PI * (.05 + .9 * i / 33); s.position.set(Math.cos(a) * 24, 4 + 2.4 * Math.sin(i * .9) + rnd() * 1.5, Math.sin(a) * 24); s.scale.setScalar(1.1 + rnd()); lights.add(s); } scene.add(lights);

  let blocks = [], sunk = 0, L = null, base = null, track = [], posts = null, spots = [], bells = [], bowl = null, bowlPost = null, dirs = '', S = null, T = null, hSeen = 0, cols = [], opt = [], open = true, tint = '#ffd84a';
  const pops = [], bits = [];
  const kill = g => { g.traverse(o => { if (o.geometry && ![boxG, cylG, ballGeo].includes(o.geometry)) o.geometry.dispose(); }); if (g.parent) g.parent.remove(g); };

  function setLevel(l) {
    if (base) kill(base); for (const p of track) kill(p); track = []; dirs = ''; L = l; base = new THREE.Group(); scene.add(base); seed = 100 + l.n * 31; hSeen = l.top; bells = []; blocks = [];
    const cx = (l.w - 1) / 2, cz = (l.d - 1) / 2;
    const top = tx(l.w * 128, l.d * 128, (x, W, H) => { x.fillStyle = '#f6deb3'; x.fillRect(0, 0, W, H); for (let i = 0; i < l.d * 16; i++) { x.strokeStyle = '#b98449'; x.globalAlpha = .05 + rnd() * .1; x.lineWidth = 1 + rnd() * 2; const y = rnd() * H; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(W / 3, y + 6, W / 1.5, y - 6, W, y); x.stroke(); } x.globalAlpha = 1;
      for (let z = 0; z < l.d; z++) for (let c = 0; c < l.w; c++) { if ((z + c) % 2) { x.fillStyle = 'rgba(190,130,70,.13)'; x.fillRect(c * 128, z * 128, 128, 128); } x.fillStyle = '#c99657'; x.beginPath(); x.arc(c * 128 + 64, z * 128 + 64, 9, 0, 7); x.fill(); x.fillStyle = '#9a6a35'; x.beginPath(); x.arc(c * 128 + 64, z * 128 + 62, 7, 0, 7); x.fill(); } });
    const side = std('#e0ae6c'), slab = new THREE.Mesh(new THREE.BoxGeometry(l.w + .1, .26, l.d + .1), [side, side, new THREE.MeshStandardMaterial({ map: top, roughness: .6 }), side, side, side]); slab.position.set(cx, -.13, cz); slab.castShadow = slab.receiveShadow = true; base.add(slab);
    for (let z = 0; z < l.d; z++) for (let x = 0; x < l.w; x++) { const k = at(l, x, z), far = Math.abs(x - l.sx) + z, tall = Y(Math.max(3, l.top - far)) + .3;
      if (k === '#') { let y = 0, i = 0; const n = Math.max(1, Math.round(tall / .74)), sz = tall / n; while (i < n) { const b = mesh(boxG, blockMat((x * 3 + z * 5 + i * 2 + l.n) % 40), x, y + sz / 2, z); b.scale.set(.74, sz, .74); b.rotation.y = (rnd() - .5) * .28; b.userData = { y: b.position.y, sink: Math.max(0, tall - .5) }; blocks.push(b); base.add(b); y += sz; i++; } }
      if (k === '~') { const m = mesh(boxG, M.water, x, .012, z, false); m.scale.set(1, .03, 1); base.add(m); }
      if (k === '*') { const g = bellToy(); g.position.set(x, 1, z); const s = mesh(cylG, M.string, x, 0, z, false); s.scale.set(.012, 1, .012); base.add(g, s); bells.push({ g, s, x, z, c: z * l.w + x, ring: 0, got: false }); }
      if ('O@J'.includes(k)) base.add(marker(k, x, z)); }
    // starting tower
    const y0 = Y(l.top), z0 = -1.35, tw = new THREE.Group(); [[-.33, -.62], [.33, -.62], [-.33, .55], [.33, .55]].forEach(([x, z]) => { const p = mesh(cylG, M.red, l.sx + x, (y0 - .3) / 2, z0 + z); p.scale.set(.055, y0 + .3, .055); tw.add(p); });
    for (let y = .5; y < y0 - .25; y += 1) { const p = mesh(boxG, M.cream, l.sx, y, z0); p.scale.set(.78, .07, 1.28); tw.add(p); }
    const foot = mesh(boxG, side, l.sx, -.15, z0); foot.scale.set(1.15, .22, 1.7); tw.add(foot); const ch = line(l, []).P.filter(q => q.i === -1); ch.push({ p: [l.sx, y0, -.5], u: [0, 1, 0] }); tw.add(trough(ch, V(l.sx, y0, -1), '#ef4136'));
    const flagPole = mesh(cylG, M.cream, l.sx + .33, y0 + .55, z0 - .62); flagPole.scale.set(.02, 1.1, .02); const fs = new THREE.Shape(); fs.moveTo(0, 0); fs.lineTo(.5, .15); fs.lineTo(0, .3); const flag = mesh(new THREE.ShapeGeometry(fs), new THREE.MeshStandardMaterial({ color: '#ffc21a', side: THREE.DoubleSide }), l.sx + .34, y0 + .78, z0 - .62); tw.add(flagPole, flag); base.add(tw);
    // bowl on a post that rises and sinks to meet the track
    const bp = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; bp.push(new THREE.Vector2(Math.sin(a) * .52, -.47 + (1 - Math.cos(a)) * .43)); } bowl = new THREE.Group(); bowl.add(mesh(new THREE.LatheGeometry(bp, 40), M.bowl)); const rim = mesh(new THREE.TorusGeometry(.525, .035, 10, 44), M.rim, 0, -.035, 0); rim.rotation.x = Math.PI / 2; bowl.add(rim); bowl.position.set(l.bx, y0, l.bz); bowlPost = mesh(cylG, M.red, l.bx, 1, l.bz); base.add(bowl, bowlPost); const bf = mesh(cylG, M.cream, l.bx, .05, l.bz); bf.scale.set(.34, .1, .34); base.add(bf);
    posts = new THREE.InstancedMesh(cylG, M.post, 90); posts.castShadow = true; posts.count = 0; base.add(posts);
    const r = Math.max(l.w, l.d) / 2 + 2.4; sun.position.set(cx - 4.5, 11, cz + 3.5); sun.target.position.set(cx, .8, cz); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 24 }); sun.shadow.camera.updateProjectionMatrix(); table.position.set(cx, -.3, cz); lights.position.set(cx, 0, cz);
    setTrack('', []); frame(true);
  }
  /* what a special spot will turn into, drawn as a see-through toy at the height of the open end */
  function marker(k, x, z) { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: k === 'O' ? '#ff6db3' : k === '@' ? '#a04fe0' : '#ff8420', transparent: true, opacity: .92, roughness: .4 }); g.position.set(x, 0, z);
    const pad = mesh(new THREE.CylinderGeometry(.42, .42, .035, 32), m, 0, .02, 0, false), up = new THREE.Group();
    if (k === 'O') { const t = mesh(new THREE.TorusGeometry(.3, .045, 10, 36), m); up.add(t); } else if (k === '@') { const c = new THREE.CatmullRomCurve3(Array.from({ length: 28 }, (_, i) => V(Math.cos(i * .5) * .24, .3 - i * .021, Math.sin(i * .5) * .24))); up.add(mesh(new THREE.TubeGeometry(c, 70, .035, 8), m)); }
    else { const w = new THREE.Shape(); w.moveTo(-.3, -.12); w.lineTo(.3, -.12); w.quadraticCurveTo(.12, -.1, .3, .18); w.lineTo(.3, -.12); const s = new THREE.Shape(); s.moveTo(-.32, -.14); s.quadraticCurveTo(.12, -.12, .3, .2); s.lineTo(.3, -.14); up.add(mesh(new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }).translate(0, 0, -.15), m)); }
    g.add(pad, up); g.userData = { k, up, c: z * L.w + x }; toys.push(g); return g; }
  let toys = [];

  function setTrack(d, own, quiet) {
    let keep = 0; while (keep < d.length && keep < dirs.length && d[keep] === dirs[keep] && cols[keep] === own[keep]) keep++;
    const added = d.length > keep, removed = track.length > keep; while (track.length > keep) kill(track.pop());
    dirs = d; cols = [...own]; S = walk(L, [...d].map(Number)); T = line(L, [...d].map(Number));
    for (let i = keep; i < S.pieces.length; i++) { const p = S.pieces[i], o = V(p.x, Y(p.h), p.z), g = new THREE.Group(); const P = pieceLine(p); if (p.k === 'J') { g.add(trough(P.slice(0, 11), o, COLORS[own[i] % 8] || COLORS[0])); } else if (p.k === 'O') g.add(rails(P, o, COLORS[own[i] % 8] || COLORS[0])); else g.add(trough(P, o, COLORS[own[i] % 8] || COLORS[0]));
      if (p.k === '@') { const c = mesh(cylG, M.cream, 0, 0, 0); c.position.set(p.x, Y(p.h) / 2 + .12, p.z); c.scale.set(.05, Y(p.h) + .24, .05); g.add(c); const b = mesh(new THREE.SphereGeometry(.1, 14, 10), M.red, p.x, Y(p.h) + .3, p.z); g.add(b); }
      scene.add(g); track.push(g); if (!quiet && !calm) pops.push({ g, t: -(i - keep) * .05 }); }
    // posts under every piece, except where other track runs below: there its neighbours hold it up
    const m = new THREE.Matrix4(); let n = 0; const post = (x, z, y) => { m.makeScale(.05, y, .05).setPosition(x, y / 2, z); if (n < 90) posts.setMatrixAt(n++, m); };
    S.pieces.forEach((p, i) => { if (p.k === '@') return; const under = S.pieces.some((q, j) => j !== i && q.x === p.x && q.z === p.z && q.h < p.h), y = Y(p.h - .5) - .07;
      if (p.k === 'O') { post(p.x, p.z, y); return; } if (!under) post(p.x + (p.out === p.dir ? 0 : (DX[p.out] - DX[p.dir]) * .14), p.z + (p.out === p.dir ? 0 : (DZ[p.out] - DZ[p.dir]) * .14), y); });
    posts.count = n; posts.instanceMatrix.needsUpdate = true;
    const rung = new Set(S.pieces.map(p => p.z * L.w + p.x)); for (const b of bells) { const g = rung.has(b.c); if (g && !b.got) b.ring = 1; b.got = g; }
    toys = toys.filter(t => t.parent === base); for (const t of toys) t.visible = !rung.has(t.userData.c);
    refresh(); return { added, removed };
  }
  /* glowing spots where the track can go next */
  const arrowTx = tx(256, 256, x => { x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.arc(128, 128, 118, 0, 7); x.fill(); x.lineWidth = 30; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#13324a'; x.beginPath(); x.moveTo(72, 118); x.lineTo(128, 172); x.lineTo(184, 118); x.moveTo(128, 78); x.lineTo(128, 164); x.stroke(); });
  const spotG = new THREE.CircleGeometry(.34, 36);
  for (let i = 0; i < 3; i++) { const g = new THREE.Group(), d = new THREE.Mesh(spotG, new THREE.MeshBasicMaterial({ map: arrowTx, color: '#ffd84a', transparent: true, depthTest: false, toneMapped: false })), h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTx, color: '#ffe27a', transparent: true, opacity: .8, depthTest: false, depthWrite: false })); d.rotation.x = -Math.PI / 2; d.renderOrder = 6; h.renderOrder = 5; h.scale.setScalar(1.25); const f = new THREE.Mesh(new THREE.PlaneGeometry(.92, .92), new THREE.MeshBasicMaterial({ color: '#fff3a8', transparent: true, opacity: .55, depthWrite: false })); f.rotation.x = -Math.PI / 2; const st = mesh(cylG, new THREE.MeshBasicMaterial({ color: '#fff3a8', transparent: true, opacity: .45, depthWrite: false }), 0, 0, 0, false); st.receiveShadow = false; g.add(h, d, f, st); g.userData = { d, h, f, st }; scene.add(g); spots.push(g); }
  function refresh() { opt = open && S && !S.done ? options(L, S) : []; spots.forEach((g, i) => { const o = opt[i]; g.visible = !!o; if (!o) return; const y = Y(o.h) + (o.bowl ? .12 : .06); g.userData.o = o; g.position.set(o.x, 0, o.z); g.userData.d.position.y = y; g.userData.h.position.y = y; g.userData.d.rotation.z = [0, Math.PI / 2, Math.PI, -Math.PI / 2][o.e]; g.userData.f.position.y = .04; g.userData.st.position.y = y / 2; g.userData.st.scale.set(.016, y, .016); }); }
  const setOpen = (b, c) => { open = b; if (c) tint = c; refresh(); };

  /* ---------- camera ---------- */
  let yaw = -.24, pitch = .9, size = [1, 1], pad = { t: 90, b: 190 }, want = { p: V(0, 0, 0), l: V(0, 0, 0) }, cur = { p: V(0, 5, 9), l: V(0, 0, 0) }, chase = null, snapTo = true, idle = 0;
  function fit() { const w = innerWidth, h = innerHeight; size = [w, h]; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); frame(); }
  /* closest view from this angle that keeps the whole toy clear of the buttons */
  function frame(jump) {
    if (!L) return; const y1 = Y(L.top) + .75, pts = []; for (const x of [-.55, L.w - .45]) for (const z of [-.5, L.d - .3]) for (const y of [0, Y(L.top - z) + .1]) pts.push(V(x, y, z)); for (const x of [-.5, .5]) pts.push(V(L.sx + x, y1, -2), V(L.sx + x, 0, -2));
    const dir = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), right = V(Math.cos(yaw), 0, -Math.sin(yaw)), up = dir.clone().cross(right), f = Math.tan(camera.fov * Math.PI / 360), [w, h] = size, mx = .95 * f * w / h, T1 = f * (1 - 2 * pad.t / h), B1 = f * (1 - 2 * pad.b / h);
    const c = V((L.w - 1) / 2, .9, (L.d - 1) / 2), q = pts.map(p => { const v = p.clone().sub(c); return [v.dot(right), v.dot(up), v.dot(dir)]; }); let lo = 3, hi = 60, best = null;
    for (let i = 0; i < 26; i++) { const D = (lo + hi) / 2; let l = -1e9, r = 1e9, b = -1e9, t = 1e9; for (const [x, y, z] of q) { const e = D - z; l = Math.max(l, x - mx * e); r = Math.min(r, x + mx * e); b = Math.max(b, y - T1 * e); t = Math.min(t, y + B1 * e); } if (l <= r && b <= t && D > 4) { best = [D, (l + r) / 2, (b + t) / 2]; hi = D; } else lo = D; }
    if (!best) best = [hi, 0, 0]; want.l = c.clone().addScaledVector(right, best[1]).addScaledVector(up, best[2]); want.p = want.l.clone().addScaledVector(dir, best[0]); if (jump) snapTo = true;
  }
  const orbit = (dx, dy) => { yaw -= dx * .007; pitch = Math.max(.42, Math.min(1.42, pitch + dy * .006)); frame(); };
  const follow = f => { chase = f; };          // () => {p:Vector3, d:distance} or null for the whole table

  /* ---------- touch ---------- */
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2(), plane = new THREE.Plane(V(0, 1, 0), 0), hit = V(0, 0, 0), sc = V(0, 0, 0);
  const screen = (x, y, z) => { sc.set(x, y, z).project(camera); return [(sc.x + 1) / 2 * size[0], (1 - sc.y) / 2 * size[1]]; };
  /* the choice under a finger: the nearest glowing spot, or one further along the same straight line */
  function pick(X, Y0) { if (!S || S.done) return null; let b = null, bd = 46; for (const o of opt) { const [x, y] = screen(o.x, Y(o.h) + .06, o.z), d = Math.hypot(x - X, y - Y0); if (d < bd) { bd = d; b = o; } } return b; }
  function cell(X, Y0) { nd.set(X / size[0] * 2 - 1, 1 - Y0 / size[1] * 2); ray.setFromCamera(nd, camera); plane.constant = -Y(S.h - 1); const p = ray.ray.intersectPlane(plane, hit); if (!p) return null; return { x: Math.round(p.x), z: Math.round(p.z), off: Math.max(Math.abs(p.x - Math.round(p.x)), Math.abs(p.z - Math.round(p.z))) }; }
  const nearEnd = (X, Y0) => { if (!S) return false; const [x, y] = screen(S.x, Y(S.h), S.z); return Math.hypot(x - X, y - Y0) < 40; };

  /* ---------- marbles on the line ---------- */
  const fwd = V(0, 0, 0), up = V(0, 0, 0), side = V(0, 0, 0), qt = new THREE.Quaternion(), old = V(0, 0, 0);
  function put(m, s, u, n, slot) {      // slot: resting place in the bowl
    const q = onLine(T, s, n); fwd.set(...q.t).normalize(); up.set(...q.u); side.copy(fwd).cross(up).normalize(); up.copy(side).cross(fwd).normalize(); old.copy(m.position);
    const inB = q.f === 'b', lane = inB ? 0 : u, k = Math.abs(lane) / .25, lift = q.f === 'a' ? R : R + .13 * k * k * .8; m.position.set(...q.p).addScaledVector(side, lane).addScaledVector(up, lift);
    if (inB) m.position.y += .03; const ds = old.distanceTo(m.position); if (ds > 1e-5 && ds < .6) { qt.setFromAxisAngle(side.copy(up).cross(fwd).normalize(), ds / R); m.quaternion.premultiply(qt); } return q; }

  /* the pile at the bottom of the bowl: the winner in the middle, the rest around it. k 0..1 slides a marble there */
  const nest = V(0, 0, 0);
  function settle(m, place, n, k) { const a = (place - 2) / Math.max(1, n - 1) * 6.283, r = place === 1 ? 0 : .25; nest.set(L.bx + Math.cos(a) * r, bowl.position.y + (place === 1 ? -.35 : -.275), L.bz + Math.sin(a) * r); m.position.lerp(nest, k * k * (3 - 2 * k)); }

  function burst(p, color, n, sp = 1) { if (calm) n = Math.min(n, 6); for (let i = 0; i < n; i++) { const s = new THREE.Mesh(boxG, new THREE.MeshBasicMaterial({ color: color || COLORS[(Math.random() * 8) | 0], transparent: true, side: THREE.DoubleSide })); s.scale.set(.07, .004, .05); s.position.copy(p); const a = Math.random() * 6.283, v = (.5 + Math.random()) * sp; s.userData = { v: V(Math.cos(a) * v, 1.8 * sp + Math.random() * 2 * sp, Math.sin(a) * v), r: V(Math.random() * 9, Math.random() * 9, Math.random() * 9), t: 0 }; scene.add(s); bits.push(s); } }

  function tick(dt, t) {
    if (!L) return; const hh = S ? S.h : L.top; hSeen += (hh - hSeen) * Math.min(1, dt * 9); const py = Y(hSeen), pulse = .5 + .5 * Math.sin(t * 5);
    bowl.position.y = py; bowlPost.position.y = (py - .5) / 2; bowlPost.scale.set(.07, Math.max(.05, py - .5), .07);
    // while the camera rides along, the toy blocks slide down into the board so they never hide a marble
    const low = chase && chase() ? 1 : 0; if (Math.abs(low - sunk) > .001) { sunk += (low - sunk) * Math.min(1, dt * 4); for (const b of blocks) { b.position.y = b.userData.y - b.userData.sink * sunk; b.visible = b.position.y > -.5; } }
    for (const b of bells) { const p = S.pieces.find(q => q.z * L.w + q.x === b.c), y = p ? Y(p.h) + .62 : py + .3; b.g.position.y += (y + Math.sin(t * 2 + b.x) * .025 - b.g.position.y) * Math.min(1, dt * 8); b.g.rotation.y += dt * 1.1; if (b.ring > 0) { b.ring = Math.max(0, b.ring - dt * .9); } b.g.rotation.z = Math.sin(t * 26) * .55 * b.ring; b.g.scale.setScalar(1.15 + b.ring * .5); b.s.visible = !p; const l = Math.max(.1, b.g.position.y - .12); b.s.scale.y = l; b.s.position.y = l / 2; }
    for (const g of toys) if (g.visible) { const u = g.userData; u.up.position.y = py + .22; u.up.rotation.y = u.k === 'J' ? 0 : t * .9; if (u.k === 'J') u.up.rotation.y = -Math.PI / 2; }
    for (const g of spots) if (g.visible) { const u = g.userData, k = calm ? 1 : 1 + pulse * .13; u.d.scale.setScalar(k); u.h.material.opacity = .45 + pulse * .5; u.f.material.opacity = .3 + pulse * .35; u.d.material.color.set(tint); }
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += dt; const k = Math.max(0, Math.min(1, p.t / .2)); p.g.visible = p.t > 0; p.g.position.y = (1 - k * k) * .5; if (k >= 1) { p.g.position.y = 0; pops.splice(i, 1); } }
    for (let i = bits.length - 1; i >= 0; i--) { const s = bits[i], u = s.userData; u.t += dt; u.v.y -= 5.5 * dt; u.v.multiplyScalar(1 - dt * .9); s.position.addScaledVector(u.v, dt); s.rotation.x += u.r.x * dt; s.rotation.y += u.r.y * dt; s.material.opacity = Math.min(1, (2.2 - u.t) * 2); if (u.t > 2.2 || s.position.y < -.28) { scene.remove(s); s.material.dispose(); bits.splice(i, 1); } }
    lights.children.forEach((s, i) => { s.material.opacity = .38 + .14 * Math.sin(t * .8 + i * 1.7); });
    let P = want.p, Q = want.l, e = snapTo ? 1 : 1 - Math.exp(-dt * 5); const c = chase && chase(); if (c) { const cp = Math.min(1.2, Math.max(.98, pitch)); Q = c.p.clone(); Q.y -= c.low === undefined ? .35 : c.low; P = c.p.clone().add(V(Math.sin(yaw) * Math.cos(cp), Math.sin(cp), Math.cos(yaw) * Math.cos(cp)).multiplyScalar(c.d)); e = 1 - Math.exp(-dt * 3.6); }
    cur.p.lerp(P, e); cur.l.lerp(Q, e); snapTo = false; camera.position.copy(cur.p); camera.lookAt(cur.l); renderer.render(scene, camera);
  }
  addEventListener('resize', fit); fit();
  const ring = p => { const b = bells.find(q => q.x === p.x && q.z === p.z); if (b) b.ring = 1; };
  return { ring, scene, camera, renderer, setLevel, setTrack, setOpen, tick, pick, cell, nearEnd, orbit, follow, put, settle, burst, fit, frame, setPad(t, b) { if (pad.t !== t || pad.b !== b) { pad = { t, b }; frame(); } }, screen, get S() { return S; }, get T() { return T; }, get L() { return L; }, get opt() { return opt; }, get yaw() { return yaw; }, bowlAt: () => bowl.position };
}

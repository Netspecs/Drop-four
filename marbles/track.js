/* Clack & Roll — the rules of the track: boards, which piece may go where, hints, and the line the marble follows.
   No drawing in here, so it runs the same on every phone and in tests.

   A run is just a list of exits. The open end sits in a cell, heading in a direction; choosing the next cell
   (ahead, left or right) lays the piece in between. Every piece goes down a step, so track can cross under itself. */
export const DX = [0, 1, 0, -1], DZ = [1, 0, -1, 0];            // 0 towards you, 1 right, 2 away, 3 left
export const STEP = 0.12, GAP = 4;                              // height of one step; steps needed to pass under other track
const COST = { O: 1, '@': 6, J: 2 };                            // loop, corkscrew, jump; anything else is 1

/* v start column (first row only) · B bowl · * bell · # toy blocks · O loop · @ corkscrew · J jump ramp · ~ water (jump it) */
const BOARDS = [
  ['.v.', '...', '.O.', '...', '.B.'],
  ['v...', '....', '*...', '....', '...B'],
  ['.v..', '....', '#@##', '*...', '...B'],
  ['..v..', '.....', '*...*', '##O##', '.....', '..B..'],
  ['.v...', '.....', '.*.*.', '.J.J.', '~~~~~', '.....', '...B.'],
  ['..v..', '.....', '#.#.#', '.*.*.', '##@##', '.....', '*.B..'],
  ['v....', '..#..', '..O.*', '..#..', '*....', '.#J#.', '~~~~~', '..B..'],
  ['...v.', '.....', '.*...', '##O##', '.....', '#.@.*', '.....', '.*.#.', '...B.'],
  ['..v...', '*....*', '..##..', '.O..O.', '......', '.J..J.', '~~~~~~', '*.....', '...B..'],
  ['v.....', '...#.*', '.@.#..', '...O..', '*..#..', '...#@.', '.*....', '.....B'],
  ['..v...', '.*..*.', '......', '.J##J.', '~~~~~~', '..*...', '.#.O..', '....J.', '~~~~~~', '..B...'],
  ['...v..', '*....*', '.#..#.', '..@...', '*....*', '##OO##', '......', '..B...']
];
function parse(rows) {
  const L = { w: rows[1].length, d: rows.length - 1, sx: rows[0].indexOf('v'), cells: rows.slice(1), bells: [] };
  for (let z = 0; z < L.d; z++) for (let x = 0; x < L.w; x++) { const c = L.cells[z][x]; if (c === 'B') { L.bx = x; L.bz = z; } if (c === '*') L.bells.push(z * L.w + x); }
  return L;
}
export const at = (L, x, z) => x < 0 || z < 0 || x >= L.w || z >= L.d ? '#' : L.cells[z][x];
const TOY = 'O@J';

/* the open end after laying `dirs`; also every piece on the way */
export function walk(L, dirs) {
  const S = { pieces: [], x: L.sx, z: 0, dir: 0, h: L.top, done: false, rung: 0 };
  for (const e of dirs) {
    const k = at(L, S.x, S.z), p = { x: S.x, z: S.z, dir: S.dir, out: e, h: S.h, k: TOY.includes(k) ? k : '.', bell: k === '*' && !S.pieces.some(q => q.x === S.x && q.z === S.z) };
    p.drop = COST[k] || 1; S.pieces.push(p); if (p.bell) S.rung++;
    const n = k === 'J' ? 2 : 1; S.x += DX[e] * n; S.z += DZ[e] * n; S.h -= p.drop; S.dir = e;
    if (at(L, S.x, S.z) === 'B') { S.done = true; break; }
  }
  return S;
}
const clear = (S, x, z, h, toy) => { for (const p of S.pieces) {
  if (p.x === x && p.z === z && (toy || p.k !== '.' || Math.abs(p.h - h) < GAP)) return false;
  if (p.k === 'J' && p.x + DX[p.out] === x && p.z + DZ[p.out] === z && Math.abs(p.h - h) < GAP + 1) return false; } return true; };
/* may the open end leave towards e? gives the cell it reaches */
export function canGo(L, S, e) {
  if (S.done || e === (S.dir + 2) % 4) return null;
  const k = at(L, S.x, S.z); if ((k === 'O' || k === 'J') && e !== S.dir) return null;
  let x = S.x + DX[e], z = S.z + DZ[e]; const h = S.h - (COST[k] || 1);
  if (k === 'J') { if (!'.~'.includes(at(L, x, z)) || !clear(S, x, z, S.h - 1)) return null; x += DX[e]; z += DZ[e]; }
  const n = at(L, x, z); if (n === '#' || n === '~') return null;
  if (n === 'B') return { e, x, z, h, bowl: true };
  if (h < (COST[n] || 1) || (x === S.x && z === S.z) || !clear(S, x, z, h, TOY.includes(n))) return null;
  return { e, x, z, h };
}
export const options = (L, S) => [0, 1, 2, 3].map(e => canGo(L, S, e)).filter(Boolean);

/* ---------- finding a way (for hints, and to prove every board can be solved) ---------- */
/* fewest steps down to the bowl from every (cell, heading, bells still to ring), as if track could pass through itself */
function table(L) {
  if (L.tab) return L.tab; const N = L.w * L.d, B = L.bells.length, M = 1 << B, D = new Int16Array(N * 4 * M).fill(999), rev = new Map(), id = (c, d, m) => (m * N + c) * 4 + d, E = { pieces: [] };
  const heap = [[], [], [], [], [], [], []]; let cost = 0;
  for (let m = 0; m < M; m++) for (let c = 0; c < N; c++) { const x = c % L.w, z = (c / L.w) | 0, k = at(L, x, z); if ('#~B'.includes(k)) continue;
    for (let d = 0; d < 4; d++) { const i = L.bells.indexOf(c), m2 = i < 0 ? m : m & ~(1 << i);
      for (let e = 0; e < 4; e++) { const g = canGo(L, { ...E, x, z, dir: d, h: 99, done: false }, e); if (!g || (g.bowl && m2)) continue;
        const to = g.bowl ? -1 : id(g.z * L.w + g.x, e, m2), w = COST[k] || 1; if (!rev.has(to)) rev.set(to, []); rev.get(to).push([id(c, d, m), w]); } } }
  const push = (n, v) => { if (n < 0 || v < D[n]) { if (n >= 0) D[n] = v; (heap[v] = heap[v] || []).push(n); } }; push(-1, 0);
  for (; cost < heap.length; cost++) for (const n of heap[cost] || []) { if (n >= 0 && D[n] !== cost) continue; for (const [p, w] of rev.get(n) || []) push(p, cost + w); }
  return (L.tab = { D, id });
}
/* the shortest real way from here that rings every bell in `want` (a bitmask); null if there is none within the height left */
export function solve(L, dirs, want, budget = 60000) {
  const T = table(L), S0 = walk(L, dirs); if (S0.done) return []; let need = want;
  for (const p of S0.pieces) { const i = L.bells.indexOf(p.z * L.w + p.x); if (i >= 0) need &= ~(1 << i); }
  const path = [...dirs], base = path.length; let nodes = 0, bound = T.D[T.id(S0.z * L.w + S0.x, S0.dir, need)];
  const dive = (S, m, left) => {
    if (++nodes > budget) return -1; const c = S.z * L.w + S.x, est = T.D[T.id(c, S.dir, m)]; if (est > left) return est - left;
    const i = L.bells.indexOf(c), m2 = i < 0 ? m : m & ~(1 << i), w = COST[at(L, S.x, S.z)] || 1; let over = 999;
    for (const e of [S.dir, (S.dir + 1) % 4, (S.dir + 3) % 4]) { const g = canGo(L, S, e); if (!g || (g.bowl && m2)) continue; path.push(e); if (g.bowl) return 0;
      const r = dive(walk(L, path), m2, left - w); if (r <= 0) return r; over = Math.min(over, r); path.pop(); }
    return over; };
  while (bound <= S0.h && bound < 999) { const r = dive(S0, need, bound); if (r === 0) return path.slice(base); if (r < 0 || r >= 999) return null; bound += r; }
  return null;
}
/* what to do next: an exit to take, or 'undo' when this way is stuck */
export function hint(L, dirs) {
  const S = walk(L, dirs); if (S.done) return null; const all = (1 << L.bells.length) - 1;
  const p = solve(L, dirs, all, 8000) || solve(L, dirs, 0, 8000); return p && p.length ? p[0] : dirs.length ? 'undo' : null;
}

/* ---------- boards past the hand-made ones: rolled from the number, so every phone gets the same one ---------- */
function rng(a) { return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function roll(n) {
  const R = rng(n * 7919 + 5), pick = k => Math.floor(R() * k);
  for (;;) {
    const w = 5 + pick(2), d = 6 + pick(3), g = Array.from({ length: d }, () => Array(w).fill('.')), sx = pick(w), bx = pick(w); g[d - 1][bx] = 'B';
    const river = R() < .55 ? 2 + pick(d - 4) : -1; if (river > 0) { g[river].fill('~'); for (let i = 0; i < 2; i++) g[river - 1][pick(w)] = 'J'; }
    const put = (c, k) => { for (let i = 0; i < k; i++) { const x = pick(w), z = pick(d); if (g[z][x] === '.' && !(z === 0 && x === sx)) g[z][x] = c; } };
    put('O', 1 + pick(2)); put('@', pick(3)); put('*', 3 + pick(2)); put('#', 3 + pick(5));
    const L = parse([' '.repeat(sx) + 'v', ...g.map(r => r.join(''))]); if (L.bells.length < 2 || L.bells.length > 4) continue;
    L.top = 60; const p = solve(L, [], (1 << L.bells.length) - 1, 20000); if (!p) continue; const S = walk(L, p); if (p.length < 11 || p.length > 20 || !S.pieces.some(q => q.k !== '.')) continue;
    return L;
  }
}
const made = new Map();
export const HAND = BOARDS.length;
export function level(n) {
  n = Math.max(1, Math.min(999, n | 0)); if (made.has(n)) return made.get(n);
  const L = n <= HAND ? parse(BOARDS[n - 1]) : roll(n); L.n = n; L.top = 60;
  const best = solve(L, [], (1 << L.bells.length) - 1, 400000); L.best = best; const need = best ? 60 - walk(L, best).h : 24;
  L.top = need + (n < 3 ? 3 : 5); L.tab = null; made.set(n, L); return L;
}

/* ---------- the line a marble follows ---------- */
export const Y = h => 0.32 + h * STEP;
const smooth = t => t * t * (3 - 2 * t);
/* Points along the run: p position, u up, f: '' on wood, 'O' in a loop, 'a' in the air, 'b' in the bowl; s distance so far; i piece number.
   The first stretch is the starting chute (i = -1), the last one the swirl in the bowl (i = -2). */
export function line(L, dirs) {
  const S = walk(L, dirs), P = [], add = (x, y, z, f, i, u) => P.push({ p: [x, y, z], u: u || [0, 1, 0], f: f || '', i });
  const y0 = Y(L.top); for (let i = 0; i < 16; i++) { const t = i / 16; add(L.sx, y0 + .5 * Math.pow(1 - t, 1.6), -2.1 + 1.6 * t, '', -1); }
  S.pieces.forEach((p, i) => pieceLine(p).forEach((q, j, a) => { if (j < a.length - 1 || i === S.pieces.length - 1) P.push({ p: q.p, u: q.u, f: q.f, i }); }));
  if (S.done) { const y = Y(S.h), a0 = Math.atan2(-DZ[S.dir], -DX[S.dir]), turns = 2.6 * 2 * Math.PI; for (let i = 1; i <= 70; i++) { const t = i / 70, r = .5 - .36 * Math.pow(t, .62), a = a0 + turns * Math.pow(t, .9); add(L.bx + Math.cos(a) * r, y - .06 - .36 * Math.pow(t, .55), L.bz + Math.sin(a) * r, 'b', -2); } }
  let s = 0; P.forEach((q, i) => { if (i) { const o = P[i - 1].p; s += Math.hypot(q.p[0] - o[0], q.p[1] - o[1], q.p[2] - o[2]); } q.s = s; });
  const fin = P.findIndex(q => q.i === -2), chute = P.find(q => q.i !== -1);
  return { P, len: s, finish: fin < 0 ? s : P[fin].s, gate: chute ? chute.s : s, done: S.done, end: S };
}
export function pieceLine(p) {
  const out = [], [dx, dz] = [DX[p.dir], DZ[p.dir]], [ex, ez] = [DX[p.out], DZ[p.out]], y0 = Y(p.h), dy = -p.drop * STEP, X = p.x, Z = p.z, sx = -dz, sz = dx;
  const add = (x, y, z, f, u) => out.push({ p: [x, y, z], u: u || [0, 1, 0], f: f || '' });
  if (p.k === 'O') { const R = .46, side = .245;
    for (let i = 0; i < 8; i++) { const t = i / 8, l = -side * smooth(t); add(X + dx * (t - 1) / 2 + sx * l, y0 + dy * t * .5, Z + dz * (t - 1) / 2 + sz * l); }
    for (let i = 0; i < 32; i++) { const a = i / 32 * 2 * Math.PI, l = -side + 2 * side * i / 32, c = Math.cos(a), s = Math.sin(a); add(X + dx * R * s + sx * l, y0 + dy * .5 + R * (1 - c), Z + dz * R * s + sz * l, 'O', [-dx * s, c, -dz * s]); }
    for (let i = 0; i <= 8; i++) { const t = i / 8, l = side * (1 - smooth(t)); add(X + dx * t / 2 + sx * l, y0 + dy * (.5 + t * .5), Z + dz * t / 2 + sz * l); }
  } else if (p.k === '@') { const a0 = Math.atan2(-dz, -dx); let a1 = Math.atan2(ez, ex) - a0; while (a1 < 0) a1 += 2 * Math.PI; if (a1 < .1) a1 += 2 * Math.PI; a1 += 2 * Math.PI; if (a1 > 3.2 * Math.PI) a1 -= 2 * Math.PI;
    const N = 60, xy = []; for (let i = 0; i <= N; i++) { const t = i / N, a = a0 + a1 * smooth(t), r = .27 + .23 * Math.pow(Math.abs(1 - 2 * t), 5); xy.push([X + Math.cos(a) * r, Z + Math.sin(a) * r]); }
    const c = [0]; for (let i = 1; i <= N; i++) c.push(c[i - 1] + Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1])); xy.forEach(([x, z], i) => add(x, y0 + dy * c[i] / c[N], z));
  } else if (p.k === 'J') { for (let i = 0; i <= 10; i++) { const t = i / 10; add(X + dx * (-.5 + .8 * t), y0 - .1 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + .1 * t * t, Z + dz * (-.5 + .8 * t)); }
    const ya = out[10].p[1], yb = y0 + dy; for (let i = 1; i <= 16; i++) { const t = i / 16; add(X + dx * (.3 + 1.2 * t), ya + (yb - ya) * t + 1.3 * t * (1 - t), Z + dz * (.3 + 1.2 * t), i < 16 ? 'a' : ''); }
  } else if (p.dir === p.out) for (let i = 0; i <= 6; i++) { const t = i / 6; add(X + dx * (t - .5), y0 + dy * t, Z + dz * (t - .5)); }
  else { const cx = X - dx * .5 + ex * .5, cz = Z - dz * .5 + ez * .5; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2, c = Math.cos(a) * .5, s = Math.sin(a) * .5; add(cx - ex * c + dx * s, y0 + dy * i / 12, cz - ez * c + dz * s); } }
  return out;
}
/* where the line is at distance s: { p, u, t (forward), f, i, slope, bend } */
export function onLine(T, s, hintI) {
  const P = T.P; let i = hintI || 0; s = Math.max(0, Math.min(T.len - 1e-4, s)); if (P[i].s > s) i = 0; while (i < P.length - 2 && P[i + 1].s <= s) i++;
  const a = P[i], b = P[i + 1], d = b.s - a.s || 1e-6, k = (s - a.s) / d, mix = (p, q) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k], t = [(b.p[0] - a.p[0]) / d, (b.p[1] - a.p[1]) / d, (b.p[2] - a.p[2]) / d];
  let bend = 0; if (i > 0) { const o = P[i - 1], q = [a.p[0] - o.p[0], a.p[2] - o.p[2]], l = Math.hypot(...q) || 1, m = Math.hypot(t[0], t[2]) || 1; bend = (q[0] / l * t[2] / m - q[1] / l * t[0] / m) / d; }
  return { p: mix(a.p, b.p), u: mix(a.u, b.u), t, f: a.f, i: a.i, n: i, slope: t[1], bend };
}

/* Chess rules, for the page and for the computer player's worker (no page code in here).
   Squares are 0–63: a1 = 0, b1 = 1 … h8 = 63. Pieces: 1 pawn, 2 knight, 3 bishop, 4 rook, 5 queen, 6 king; White positive, Black negative.
   A move is one whole number, so it fits the site's shared move list: from + to*64 + promotion*4096.
   Besides moves the list can hold: RESIGN + seat, OFFER, ACCEPT, DECLINE. */
(function (root) {
  const RESIGN = 100000, OFFER = 100002, ACCEPT = 100003, DECLINE = 100004;
  const NAMES = ['', '', 'N', 'B', 'R', 'Q', 'K'];
  const mv = (f, t, p) => f | t << 6 | (p || 0) << 12, from = m => m & 63, to = m => m >> 6 & 63, promo = m => m >> 12 & 7;
  const sqName = s => 'abcdefgh'[s & 7] + ((s >> 3) + 1);
  const ON = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]], DI = [[1, 1], [1, -1], [-1, -1], [-1, 1]], ST = [[1, 0], [0, 1], [-1, 0], [0, -1]], ALL = DI.concat(ST);
  /* where each piece can go from each square, worked out once */
  const hop = ds => Array.from({ length: 64 }, (_, s) => ds.map(([x, y]) => [(s & 7) + x, (s >> 3) + y]).filter(([x, y]) => x >= 0 && x < 8 && y >= 0 && y < 8).map(([x, y]) => y * 8 + x));
  const ray = ds => Array.from({ length: 64 }, (_, s) => ds.map(([dx, dy]) => { const r = []; let x = (s & 7) + dx, y = (s >> 3) + dy; while (x >= 0 && x < 8 && y >= 0 && y < 8) { r.push(y * 8 + x); x += dx; y += dy; } return r; }).filter(r => r.length));
  const NT = hop(ON), KT = hop(ALL), BR = ray(DI), RR = ray(ST), QR = ray(ALL);
  const PA = [hop([[-1, 1], [1, 1]]), hop([[-1, -1], [1, -1]])];          // squares a white / black pawn attacks
  /* castling rights: 1 white short, 2 white long, 4 black short, 8 black long */
  const KEEP = new Array(64).fill(15); KEEP[0] = 13; KEEP[7] = 14; KEEP[4] = 12; KEEP[56] = 7; KEEP[63] = 11; KEEP[60] = 3;

  function start() { const b = new Int8Array(64), r = [4, 2, 3, 5, 6, 3, 2, 4]; for (let i = 0; i < 8; i++) { b[i] = r[i]; b[8 + i] = 1; b[48 + i] = -1; b[56 + i] = -r[i]; } return { b, t: 1, c: 15, ep: -1, half: 0, k: [4, 60] }; }
  function fen(str) {
    const [p, t, c, e, h] = str.split(' '), s = { b: new Int8Array(64), t: t === 'b' ? -1 : 1, c: 0, ep: -1, half: +h || 0, k: [4, 60] };
    p.split('/').forEach((row, i) => { let x = 0; for (const ch of row) { if (/\d/.test(ch)) x += +ch; else { const v = ' pnbrqk'.indexOf(ch.toLowerCase()), w = ch !== ch.toLowerCase(), q = (7 - i) * 8 + x++; s.b[q] = w ? v : -v; if (v === 6) s.k[w ? 0 : 1] = q; } } });
    for (const ch of c) s.c |= { K: 1, Q: 2, k: 4, q: 8 }[ch] || 0; if (e && e !== '-') s.ep = 'abcdefgh'.indexOf(e[0]) + (+e[1] - 1) * 8; return s;
  }
  /* is square q attacked by side t (1 white, -1 black)? */
  function hit(b, q, t) {
    for (const s of PA[t > 0 ? 1 : 0][q]) if (b[s] === t) return true;
    for (const s of NT[q]) if (b[s] === 2 * t) return true;
    for (const s of KT[q]) if (b[s] === 6 * t) return true;
    for (const r of BR[q]) for (const s of r) { const p = b[s]; if (p) { if (p === 3 * t || p === 5 * t) return true; break; } }
    for (const r of RR[q]) for (const s of r) { const p = b[s]; if (p) { if (p === 4 * t || p === 5 * t) return true; break; } }
    return false;
  }
  const inCheck = (s, t) => hit(s.b, s.k[t > 0 ? 0 : 1], -t);
  function pseudo(s, caps) {
    const b = s.b, t = s.t, o = [];
    for (let f = 0; f < 64; f++) {
      const p = b[f] * t; if (p <= 0) continue;
      if (p === 1) {
        const w = t > 0, y = f >> 3, last = w ? 6 : 1, add = q => { if (y === last) { o.push(mv(f, q, 5)); if (!caps) o.push(mv(f, q, 4), mv(f, q, 3), mv(f, q, 2)); } else o.push(mv(f, q)); };
        for (const q of PA[w ? 0 : 1][f]) if (b[q] * t < 0 || q === s.ep) add(q);
        const q = f + 8 * t; if (!b[q] && (!caps || y === last)) { add(q); if (!caps && y === (w ? 1 : 6) && !b[q + 8 * t]) o.push(mv(f, q + 8 * t)); }
      } else if (p === 2 || p === 6) {
        for (const q of (p === 2 ? NT : KT)[f]) { const v = b[q] * t; if (v < 0 || (!v && !caps)) o.push(mv(f, q)); }
        if (p === 6 && !caps) { const r = t > 0 ? 0 : 56, c = t > 0 ? s.c : s.c >> 2;
          if (f === r + 4 && c & 3 && !hit(b, f, -t)) {
            if (c & 1 && b[r + 7] === 4 * t && !b[r + 5] && !b[r + 6] && !hit(b, r + 5, -t)) o.push(mv(f, r + 6));
            if (c & 2 && b[r] === 4 * t && !b[r + 1] && !b[r + 2] && !b[r + 3] && !hit(b, r + 3, -t)) o.push(mv(f, r + 2)); } }
      } else for (const r of (p === 3 ? BR : p === 4 ? RR : QR)[f]) for (const q of r) { const v = b[q] * t; if (v > 0) break; if (v < 0) { o.push(mv(f, q)); break; } if (!caps) o.push(mv(f, q)); }
    }
    return o;
  }
  /* play a move on s and return what undo() needs */
  function make(s, m) {
    const b = s.b, f = from(m), q = to(m), p = b[f], a = Math.abs(p), t = s.t, u = { m, p, x: b[q], xs: q, c: s.c, ep: s.ep, half: s.half };
    if (a === 1 && q === s.ep) { u.xs = q - 8 * t; u.x = b[u.xs]; b[u.xs] = 0; }
    b[q] = promo(m) ? promo(m) * t : p; b[f] = 0;
    if (a === 6) { s.k[t > 0 ? 0 : 1] = q; if (q - f === 2) { b[f + 1] = b[f + 3]; b[f + 3] = 0; } else if (f - q === 2) { b[f - 1] = b[f - 4]; b[f - 4] = 0; } }
    s.c &= KEEP[f] & KEEP[q]; s.ep = -1;
    if (a === 1 && Math.abs(q - f) === 16) for (const n of [q - 1, q + 1]) if (n >> 3 === q >> 3 && b[n] === -t) { s.ep = f + 8 * t; break; }
    s.half = a === 1 || u.x ? 0 : s.half + 1; s.t = -t; return u;
  }
  function undo(s, u) {
    const b = s.b, f = from(u.m), q = to(u.m); s.t = -s.t; b[f] = u.p; b[q] = 0; if (u.x) b[u.xs] = u.x;
    if (Math.abs(u.p) === 6) { s.k[s.t > 0 ? 0 : 1] = f; if (q - f === 2) { b[f + 3] = b[f + 1]; b[f + 1] = 0; } else if (f - q === 2) { b[f - 4] = b[f - 1]; b[f - 1] = 0; } }
    s.c = u.c; s.ep = u.ep; s.half = u.half;
  }
  function legal(s) { return pseudo(s).filter(m => { const u = make(s, m), ok = !inCheck(s, -s.t); undo(s, u); return ok; }); }
  /* same position for the repetition rule: an en passant square only counts if the capture can really be played */
  function key(s) { let ep = s.ep; if (ep >= 0 && !legal(s).some(m => to(m) === ep && Math.abs(s.b[from(m)]) === 1)) ep = -1; return s.b.join('') + '|' + s.t + '|' + s.c + '|' + ep; }
  function bare(s) {                       // neither side could ever checkmate
    const m = []; for (let q = 0; q < 64; q++) { const p = Math.abs(s.b[q]); if (p && p !== 6) m.push([p, ((q & 7) + (q >> 3)) & 1]); }
    if (!m.length) return true; if (m.some(([p]) => p !== 2 && p !== 3)) return false; if (m.length === 1) return true;
    return m.every(([p, c]) => p === 3 && c === m[0][1]);
  }
  function san(s, m, all) {
    const f = from(m), q = to(m), a = Math.abs(s.b[f]), cap = s.b[q] || (a === 1 && q === s.ep); let r;
    if (a === 6 && Math.abs(q - f) === 2) r = q > f ? 'O-O' : 'O-O-O';
    else if (a === 1) r = (cap ? 'abcdefgh'[f & 7] + 'x' : '') + sqName(q) + (promo(m) ? '=' + NAMES[promo(m)] : '');
    else { const same = all.filter(n => n !== m && to(n) === q && from(n) !== f && s.b[from(n)] === s.b[f]); let d = ''; if (same.length) d = same.every(n => (from(n) & 7) !== (f & 7)) ? 'abcdefgh'[f & 7] : same.every(n => from(n) >> 3 !== f >> 3) ? String((f >> 3) + 1) : sqName(f); r = NAMES[a] + d + (cap ? 'x' : '') + sqName(q); }
    const u = make(s, m), ch = inCheck(s, s.t), stuck = !legal(s).length; undo(s, u); return r + (ch ? (stuck ? '#' : '+') : '');
  }
  /* Rebuild the game from the move list. whiteSeat: which player (0 or 1) has White. */
  function replay(moves, whiteSeat) {
    const s = start(), seen = new Map(), g = { s, n: 0, sans: [], last: null, taken: [], over: false, winner: -1, why: '', offer: -1, check: false, moves: [], plies: 0 };
    let all = legal(s); seen.set(key(s), 1); const seatOf = t => t > 0 ? whiteSeat : 1 - whiteSeat;
    const end = (w, why) => { g.over = true; g.winner = w; g.why = why; };
    for (const m of moves) {
      if (g.over) break; const me = seatOf(s.t);
      if (m >= RESIGN) {
        if ((m === RESIGN || m === RESIGN + 1) && g.offer < 0 && m - RESIGN === me) end(1 - me, 'resign');
        else if (m === OFFER && g.offer < 0) g.offer = me; else if (m === ACCEPT && g.offer >= 0) end(-1, 'agreed'); else if (m === DECLINE && g.offer >= 0) g.offer = -1; else break;
        g.n++; g.last = { special: m, seat: m === OFFER ? me : 1 - me }; continue;
      }
      if (g.offer >= 0 || !all.includes(m)) break;
      g.sans.push(san(s, m, all)); const u = make(s, m); if (u.x) g.taken.push(u.x);
      all = legal(s); g.n++; g.plies++; g.last = { m, from: from(m), to: to(m), promo: promo(m), piece: u.p, took: u.x, tookAt: u.xs, seat: me };
      const k = key(s), c = (seen.get(k) || 0) + 1; seen.set(k, c); const ch = inCheck(s, s.t);
      if (!all.length) end(ch ? me : -1, ch ? 'mate' : 'stalemate'); else if (bare(s)) end(-1, 'bare'); else if (c >= 3) end(-1, 'three'); else if (s.half >= 100) end(-1, 'fifty');
    }
    g.moves = g.over || g.offer >= 0 ? [] : all; g.check = inCheck(s, s.t); g.turn = seatOf(s.t); g.seen = seen; return g;
  }

  /* ---------- computer player ---------- */
  const VAL = [0, 100, 320, 330, 500, 900, 0];
  const T = { // from White's side, a8 first
    1: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 27, 27, 10, 5, 5, 0, 0, 0, 24, 24, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -22, -22, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    2: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    3: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    4: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    5: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    6: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
    7: [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50]
  };
  function evalu(s) {                      // hundredths of a pawn, good for the side to move
    let v = 0, big = 0; const b = s.b; for (let q = 0; q < 64; q++) { const p = b[q], a = p < 0 ? -p : p; if (!p) continue; if (a > 1 && a < 6) big += VAL[a]; if (a < 6) { const x = VAL[a] + T[a][p > 0 ? q ^ 56 : q]; v += p > 0 ? x : -x; } }
    const kt = T[big > 2600 ? 6 : 7]; v += kt[s.k[0] ^ 56] - kt[s.k[1]];
    if (big <= 2600 && Math.abs(v) > 250) { const d = Math.max(Math.abs((s.k[0] & 7) - (s.k[1] & 7)), Math.abs((s.k[0] >> 3) - (s.k[1] >> 3))), l = v > 0 ? s.k[1] : s.k[0], c = Math.max(Math.abs((l & 7) - 3.5), Math.abs((l >> 3) - 3.5)); v += (v > 0 ? 1 : -1) * (c * 14 + (8 - d) * 8); }   // drive a losing king to the edge
    return s.t * v;
  }
  function think(moves, whiteSeat, level, now) {
    now = now || (() => Date.now()); const g = replay(moves, whiteSeat), s = g.s; if (g.over || !g.moves.length) return { m: 0, v: 0 };
    const L = { easy: { d: 1, ms: 200, noise: 130, slip: .22 }, medium: { d: 3, ms: 500, noise: 28, slip: .03 }, hard: { d: 12, ms: 1500, noise: 6, slip: 0 } }[level] || {}; const stop = now() + L.ms;
    let nodes = 0, out = false; const kill = [];
    const order = (ms, first, ply) => { const sc = ms.map(m => { const x = Math.abs(s.b[to(m)]); return m === first ? 1e6 : x ? 1e4 + VAL[x] * 10 - VAL[Math.abs(s.b[from(m)])] : promo(m) === 5 ? 9e3 : kill[ply] === m ? 8e3 : 0; }); return ms.map((m, i) => [m, sc[i]]).sort((a, b) => b[1] - a[1]).map(x => x[0]); };
    function quiet(a, b, d) { if ((++nodes & 1023) === 0 && now() > stop) out = true; if (out) return 0; let v = evalu(s); if (v >= b || d > 8) return v; if (v > a) a = v;
      for (const m of order(pseudo(s, true), 0, 99)) { const u = make(s, m); if (inCheck(s, -s.t)) { undo(s, u); continue; } const x = -quiet(-b, -a, d + 1); undo(s, u); if (out) return 0; if (x > v) { v = x; if (x > a) a = x; if (a >= b) break; } } return v; }
    function search(d, a, b, ply) {
      if ((++nodes & 1023) === 0 && now() > stop) out = true; if (out) return 0; const ch = inCheck(s, s.t); if (ch) d++; if (d <= 0) return quiet(a, b, 0); if (s.half >= 100) return 0;
      let best = -1e6, any = false; for (const m of order(pseudo(s), 0, ply)) { const u = make(s, m); if (inCheck(s, -s.t)) { undo(s, u); continue; } any = true; const x = -search(d - 1, -b, -a, ply + 1); undo(s, u); if (out) return 0; if (x > best) { best = x; if (x > a) a = x; if (a >= b) { if (!u.x) kill[ply] = m; break; } } }
      return any ? best : ch ? -1e5 + ply : 0;
    }
    if (Math.random() < L.slip) return { m: g.moves[Math.floor(Math.random() * g.moves.length)], v: evalu(s) };
    const noise = new Map(g.moves.map(m => [m, (Math.random() - .5) * 2 * L.noise])); let list = order(g.moves.slice(), 0, 0), pick = list[0], pv = evalu(s);
    for (let d = 1; d <= L.d; d++) {
      let best = -1e9, bm = 0; const got = [];
      for (const m of list) { const u = make(s, m), again = (g.seen.get(key(s)) || 0) >= 1; const x = (again ? 0 : -search(d - 1, -1e6, -(best - 2 * L.noise > -1e6 ? best - 2 * L.noise : -1e6), 1)) + noise.get(m); undo(s, u); if (out) break; got.push([m, x]); if (x > best) { best = x; bm = m; } }
      if (bm && (!out || got.length > 1)) { pick = bm; pv = best; } if (out || best > 9e4) break; got.sort((a, b) => b[1] - a[1]); list = got.map(x => x[0]);
    }
    return { m: pick, v: pv, nodes };
  }
  root.Chess = { start, fen, legal, make, undo, inCheck, replay, think, evalu, mv, from, to, promo, sqName, bare, key, RESIGN, OFFER, ACCEPT, DECLINE };
})(typeof self !== 'undefined' ? self : globalThis);

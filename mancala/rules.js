/* Mancala rules (the classic "Kalah" six-pit game). Plain script: sets window.Mancala.
   Board: 0–5 = player A's pits (left to right from A's seat), 6 = A's store,
          7–12 = player B's pits, 13 = B's store. Stones move counterclockwise.
   A move is a pit number 0–5 counted from the mover's own left. */
(function () {
  const START = 4;
  const fresh = () => { const b = Array(14).fill(START); b[6] = 0; b[13] = 0; return b; };
  const store = p => p === 0 ? 6 : 13;
  const pitIdx = (p, k) => p === 0 ? k : 7 + k;
  const ownPit = (p, i) => p === 0 ? (i >= 0 && i <= 5) : (i >= 7 && i <= 12);
  const sideEmpty = (b, p) => { for (let k = 0; k < 6; k++) if (b[pitIdx(p, k)]) return false; return true; };
  const legal = (b, p) => { const out = []; for (let k = 0; k < 6; k++) if (b[pitIdx(p, k)]) out.push(k); return out; };

  /* Plays one move. Returns null if the move isn't allowed, else
     { b, extra, capture, over, frames } where frames are board snapshots for the animation. */
  function play(b0, p, k) {
    const i0 = pitIdx(p, k);
    if (!(k >= 0 && k <= 5) || !b0[i0]) return null;
    const b = b0.slice(), frames = [];
    let n = b[i0], i = i0; b[i0] = 0; frames.push({ b: b.slice(), hand: n, at: i0 });
    const skip = store(1 - p);
    while (n > 0) {
      i = (i + 1) % 14; if (i === skip) continue;
      b[i]++; n--; frames.push({ b: b.slice(), hand: n, at: i });
    }
    let capture = null, extra = false;
    if (i === store(p)) extra = true;
    else if (ownPit(p, i) && b[i] === 1) {
      const opp = 12 - i;
      if (b[opp] > 0) {
        capture = { at: i, from: opp, n: b[opp] + 1 };
        b[store(p)] += b[opp] + 1; b[opp] = 0; b[i] = 0;
        frames.push({ b: b.slice(), hand: 0, at: store(p), capture });
      }
    }
    let over = false;
    if (sideEmpty(b, 0) || sideEmpty(b, 1)) {
      over = true;
      for (let q = 0; q < 2; q++) for (let j = 0; j < 6; j++) { const x = pitIdx(q, j); b[store(q)] += b[x]; b[x] = 0; }
      frames.push({ b: b.slice(), hand: 0, at: -1, sweep: true });
      extra = false;
    }
    return { b, extra, capture, over, frames };
  }

  /* Replays a whole move list. first = who moved first (0 or 1). */
  function replay(moves, first) {
    let b = fresh(), turn = first, over = false, last = null, n = 0;
    for (const k of moves) {
      if (over) break;
      const r = play(b, turn, k);
      if (!r) break;
      last = { p: turn, k, r, before: b };
      b = r.b; over = r.over; n++;
      if (!r.extra) turn = 1 - turn;
    }
    return { b, turn, over, last, n, winner: over ? (b[6] > b[13] ? 0 : b[13] > b[6] ? 1 : -1) : null };
  }

  /* Computer player: alpha-beta search on store difference. */
  function bestMove(b, p, depth) {
    let best = null, bestV = -Infinity;
    const moves = legal(b, p);
    // try the most promising first: moves that end in the store
    moves.sort((x, y) => (((pitIdx(p, y) + b[pitIdx(p, y)]) % 13 === store(p) % 13) - ((pitIdx(p, x) + b[pitIdx(p, x)]) % 13 === store(p) % 13)));
    for (const k of moves) {
      const r = play(b, p, k);
      const v = search(r, p, p, depth - 1, -Infinity, Infinity) + Math.random() * 0.01;
      if (v > bestV) { bestV = v; best = k; }
    }
    return best;
  }
  function search(r, mover, me, d, a, beta) {
    const b = r.b;
    if (r.over || d <= 0) return b[store(me)] - b[store(1 - me)];
    const next = r.extra ? mover : 1 - mover;
    const moves = legal(b, next);
    if (next === me) {
      let v = -Infinity;
      for (const k of moves) { v = Math.max(v, search(play(b, next, k), next, me, r.extra ? d : d - 1, a, beta)); a = Math.max(a, v); if (a >= beta) break; }
      return v;
    } else {
      let v = Infinity;
      for (const k of moves) { v = Math.min(v, search(play(b, next, k), next, me, r.extra ? d : d - 1, a, beta)); beta = Math.min(beta, v); if (a >= beta) break; }
      return v;
    }
  }

  window.Mancala = { START, fresh, store, pitIdx, legal, play, replay, bestMove };
})();

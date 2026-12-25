/* Clack & Roll — the marble race. Runs on the host's phone; every marble is a distance along the line plus a little
   sideways wiggle in the trough. Marbles bump, squeeze past each other and never fall off a finished run. */
import { line, onLine } from './track.js';
export const R = 0.115, LANE = 0.125, PUSHES = 3;
export function newRace(L, dirs, ids) {
  const T = line(L, dirs), order = [...ids].sort(() => Math.random() - .5);
  return { t: -2.6, T, left: false, m: order.map((id, i) => ({ id, s: 1.32 - Math.floor(i / 2) * .25 - (i % 2) * .03, v: 0, u: (i % 2 ? 1 : -1) * LANE * (order.length > 1 ? 1 : 0), w: 0, k: .66 + Math.random() * .14, n: 0, wob: Math.random() * 9, push: PUSHES, place: 0 })), done: 0 };
}
export const push = (S, id) => { const m = S.m.find(x => x.id === id); if (!m || S.t < 0 || m.push < 1 || m.place) return false; m.push--; m.v += 1.25; return true; };
/* speed change at this spot of the line; loops keep a marble quick enough to stay on */
export function pull(q, m, dt, k) {
  if (q.f === 'O') m.v += (2.7 + .8 * q.u[1] - m.v) * Math.min(1, 7 * dt);
  else if (q.f === 'a') m.v = Math.max(2, m.v);
  else if (q.f === 'b') m.v += (2.2 - m.v) * Math.min(1, 2 * dt);
  else m.v = Math.max(.35, m.v + (-9.4 * q.slope - k * m.v) * dt);
}
export function step(S, dt) {
  const ev = []; const n = Math.max(1, Math.ceil(dt / .017)), d = dt / n;
  for (let z = 0; z < n; z++) {
    const before = S.t; S.t += d; for (const c of [-2, -1]) if (before < c - .001 && S.t >= c - .001) ev.push({ e: 'tick' }); if (before < 0 && S.t >= 0) ev.push({ e: 'go' }); if (S.t < 0) continue;
    const run = S.m.filter(m => !m.place), lead = Math.max(...run.map(m => m.s), 0);
    for (const m of S.m) { const q = onLine(S.T, m.s, m.n); m.n = q.n; pull(q, m, d, m.k);
      if (!m.place) m.v += (1.25 * Math.min(1, (lead - m.s) / .8) + 1.3 * Math.sin(S.t * 1.9 + m.wob) + .9 * Math.sin(S.t * .8 + m.wob * 3)) * d;      // whoever is behind rolls a touch freer
      m.w += (-55 * m.u - 5 * m.w + .8 * m.v * m.v * Math.max(-3, Math.min(3, q.bend))) * d; m.u += m.w * d; if (Math.abs(m.u) > LANE) { m.u = Math.sign(m.u) * LANE; m.w *= -.3; }
      const rest = S.T.len - .05 - (m.place ? (m.place - 1) * .24 : 0); m.s = Math.min(rest, m.s + m.v * d); if (m.place && m.s >= rest) m.v = 0;
      if (!m.place && m.s >= S.T.finish) { m.place = ++S.done; ev.push({ e: 'in', id: m.id, n: m.place }); } }
    for (let i = 0; i < S.m.length; i++) for (let j = i + 1; j < S.m.length; j++) { let a = S.m[i], b = S.m[j]; if (a.place || b.place) continue; if (a.s < b.s) [a, b] = [b, a];
      const ds = a.s - b.s, du = a.u - b.u; if (ds * ds + du * du >= 2.3 * R * R) continue;
      const side = du || (Math.random() - .5) * .02; a.w += Math.sign(side) * 2.4 * d * 60 * .5; b.w -= Math.sign(side) * 2.4 * d * 60 * .5;       // shoulder to shoulder: slide apart
      if (ds > R * .7 && b.v > a.v) { const x = b.v - a.v; if (x > .5) ev.push({ e: 'tap' }); a.v += x * .35; b.v -= x * .5; } }
  }
  if (S.done === S.m.length || S.t > 60) S.over = true;
  return ev;
}

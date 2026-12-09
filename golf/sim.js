/* Sunny Putt — mini golf course and ball physics. Units are metres; x is right, z points back
   toward the tee (holes run toward -z). The host's phone runs every putt with simulate() and sends
   the same replay frames to every phone, so everyone sees exactly the same roll. */
export const R = 0.055;          // ball radius
export const CUP_R = 0.1;        // cup radius
export const WALL_T = 0.05;      // rail thickness
export const SINK_V = 1.5;       // faster than this and the ball lips out
export const MAX_STROKES = 6;
const G_ROLL = 9.81 * 5 / 7;     // a rolling ball feels 5/7 of the slope

const rect = (x0, z0, x1, z1) => ({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1) });
const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

export const HOLES = [
  { name: 'First Putt', par: 2, poly: box(-0.8, 0.8, 0.8, -5.6), tee: [0, 0.2], cup: [0, -4.8], blocks: [rect(-0.3, -2.6, 0.3, -2.9)] },
  { name: 'Dogleg', par: 3, poly: [[-0.8, 0.8], [0.8, 0.8], [0.8, -3.6], [3.6, -3.6], [3.6, -5.4], [-0.8, -5.4]],
    walls: [[-0.8, -4.7, -0.1, -5.4]], tee: [0, 0.2], cup: [2.9, -4.5] },
  { name: 'The Hill', par: 3, poly: box(-0.8, 0.8, 0.8, -6.6), tee: [0, 0.2], cup: [0, -5.6],
    ramps: [{ ...rect(-0.8, -1.6, 0.8, -3.4), from: 0, to: 0.28 }], flats: [{ ...rect(-0.8, -3.4, 0.8, -6.6), h: 0.28 }],
    blocks: [rect(-0.22, -4.55, 0.22, -4.75)] },
  { name: 'Bumper Alley', par: 3, poly: box(-1, 0.8, 1, -6.8), tee: [0, 0.2], cup: [0, -6.0],
    bumpers: [[-0.45, -1.8, 0.2], [0.45, -2.8, 0.2], [-0.4, -3.9, 0.2], [0.42, -5.0, 0.18], [0, -3.3, 0.13]] },
  { name: 'Water Crossing', par: 3, poly: box(-1, 0.8, 1, -6.6), tee: [0, 0.2], cup: [0.4, -5.8],
    water: [rect(-1, -2.4, -0.3, -3.6), rect(0.3, -2.4, 1, -3.6)], sand: [rect(-0.5, -4.6, 0.5, -5.2)] },
  { name: 'Volcano', par: 3, poly: box(-1.2, 0.8, 1.2, -6.2), tee: [0, 0.2], cup: [0, -4.4],
    mounds: [{ x: 0, z: -4.4, r: 1.3, h: 0.3 }], bumpers: [[-0.75, -5.6, 0.16], [0.75, -5.6, 0.16]] }
];

const inRect = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
export function inPoly(poly, x, z) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
export function heightAt(h, x, z) {
  let y = 0;
  for (const f of h.flats || []) if (inRect(f, x, z)) y = f.h;
  for (const r of h.ramps || []) if (inRect(r, x, z)) { const t = (r.z1 - z) / (r.z1 - r.z0); y = r.from + (r.to - r.from) * t; }
  for (const m of h.mounds || []) { const d = Math.hypot(x - m.x, z - m.z); if (d < m.r) y += m.h * 0.5 * (1 + Math.cos(Math.PI * d / m.r)); }
  return y;
}
function slope(h, x, z) {
  const e = 0.01;
  return [(heightAt(h, x + e, z) - heightAt(h, x - e, z)) / (2 * e), (heightAt(h, x, z + e) - heightAt(h, x, z - e)) / (2 * e)];
}
/* every rail as a line segment [x1,z1,x2,z2] */
export function segments(h) {
  const s = [];
  h.poly.forEach((p, i) => { const q = h.poly[(i + 1) % h.poly.length]; s.push([p[0], p[1], q[0], q[1]]); });
  for (const w of h.walls || []) s.push(w);
  for (const b of h.blocks || []) { const c = box(b.x0, b.z0, b.x1, b.z1); c.forEach((p, i) => { const q = c[(i + 1) % 4]; s.push([p[0], p[1], q[0], q[1]]); }); }
  return s;
}
export const speedFor = p => 0.25 + 4.75 * Math.pow(Math.max(0, Math.min(1, p)), 1.5);

/* Run one putt. Returns { f: [x,z,x,z,...] in mm at 60 frames a second, hits: [frame numbers],
   end: [x,z], sunk, water }. */
export function simulate(h, from, angle, power) {
  const segs = h._segs || (h._segs = segments(h));
  let x = from[0], z = from[1];
  const sp = speedFor(power);
  let vx = Math.cos(angle) * sp, vz = Math.sin(angle) * sp;
  const dt = 1 / 240, f = [], hits = [];
  const rec = () => f.push(Math.round(x * 1000), Math.round(z * 1000));
  rec();
  let sunk = false, water = false, step = 0, lastHit = -99;
  const hitR = R + WALL_T / 2;
  while (step < 240 * 16) {
    const [gx, gz] = slope(h, x, z);
    vx -= G_ROLL * gx * dt; vz -= G_ROLL * gz * dt;
    const inSand = (h.sand || []).some(r => inRect(r, x, z));
    const a = inSand ? 2.8 : 0.5, b = inSand ? 1.2 : 0.3;
    let v = Math.hypot(vx, vz);
    if (v > 0) { const dec = (a + b * v) * dt; if (dec >= v) { vx = 0; vz = 0; } else { vx *= (v - dec) / v; vz *= (v - dec) / v; } }
    // the cup: the lip pulls the ball in, a slow ball drops
    const cdx = h.cup[0] - x, cdz = h.cup[1] - z, cd = Math.hypot(cdx, cdz);
    if (cd < CUP_R) { vx += cdx / (cd || 1) * 5 * dt; vz += cdz / (cd || 1) * 5 * dt; }
    x += vx * dt; z += vz * dt;
    for (const s of segs) {
      const ex = s[2] - s[0], ez = s[3] - s[1], L2 = ex * ex + ez * ez;
      let t = L2 ? ((x - s[0]) * ex + (z - s[1]) * ez) / L2 : 0; t = Math.max(0, Math.min(1, t));
      const qx = s[0] + ex * t, qz = s[1] + ez * t, dx = x - qx, dz = z - qz, d = Math.hypot(dx, dz);
      if (d < hitR && d > 1e-9) {
        const nx = dx / d, nz = dz / d; x = qx + nx * hitR; z = qz + nz * hitR;
        const vn = vx * nx + vz * nz;
        if (vn < 0) { vx -= 1.72 * vn * nx; vz -= 1.72 * vn * nz; vx *= 0.97; vz *= 0.97; if (-vn > 0.35 && step - lastHit > 12) { hits.push(f.length >> 1); lastHit = step; } }
      }
    }
    for (const [bx, bz, br] of h.bumpers || []) {
      const dx = x - bx, dz = z - bz, d = Math.hypot(dx, dz), rr = br + R;
      if (d < rr && d > 1e-9) {
        const nx = dx / d, nz = dz / d; x = bx + nx * rr; z = bz + nz * rr;
        const vn = vx * nx + vz * nz;
        if (vn < 0) { const kick = Math.min(0.6, -vn * 0.25); vx -= (1.9 * vn - kick) * nx; vz -= (1.9 * vn - kick) * nz; if (step - lastHit > 12) { hits.push(f.length >> 1); lastHit = step; } }
      }
    }
    step++;
    if (step % 4 === 0) rec();
    v = Math.hypot(vx, vz);
    const cd2 = Math.hypot(h.cup[0] - x, h.cup[1] - z);
    if (cd2 < CUP_R * 0.75 && v < SINK_V) { sunk = true; x = h.cup[0]; z = h.cup[1]; rec(); break; }
    if ((h.water || []).some(r => inRect(r, x, z))) { water = true; rec(); break; }
    if (v < 0.04 && cd2 > CUP_R) { const [sx, sz] = slope(h, x, z); if (Math.hypot(sx, sz) * G_ROLL < 0.45) { rec(); break; } }
  }
  return { f, hits, end: [Math.round(x * 1000) / 1000, Math.round(z * 1000) / 1000], sunk, water };
}

/* Walking distance to the cup over the course, on a 10 cm grid, for the computer player. */
export function distField(h) {
  if (h._df) return h._df;
  const xs = h.poly.map(p => p[0]), zs = h.poly.map(p => p[1]), S = 0.1;
  const x0 = Math.min(...xs), z0 = Math.min(...zs), W = Math.ceil((Math.max(...xs) - x0) / S) + 1, D = Math.ceil((Math.max(...zs) - z0) / S) + 1;
  const ok = new Uint8Array(W * D), dist = new Float32Array(W * D).fill(1e9);
  for (let i = 0; i < W; i++) for (let j = 0; j < D; j++) {
    const x = x0 + i * S, z = z0 + j * S;
    let pass = inPoly(h.poly, x, z) && !(h.water || []).some(r => inRect(r, x, z)) && !(h.blocks || []).some(r => inRect(r, x, z))
      && !(h.bumpers || []).some(([bx, bz, br]) => Math.hypot(x - bx, z - bz) < br + R);
    ok[i * D + j] = pass ? 1 : 0;
  }
  const ci = Math.round((h.cup[0] - x0) / S), cj = Math.round((h.cup[1] - z0) / S);
  const q = [[ci, cj]]; dist[ci * D + cj] = 0;
  // simple label-correcting search (the grid is small)
  while (q.length) {
    const [i, j] = q.shift(), d0 = dist[i * D + j];
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= W || b >= D || !ok[a * D + b]) continue;
      const nd = d0 + S * (di && dj ? 1.4142 : 1); if (nd < dist[a * D + b] - 1e-6) { dist[a * D + b] = nd; q.push([a, b]); }
    }
  }
  const at = (x, z) => { const i = Math.round((x - x0) / S), j = Math.round((z - z0) / S); if (i < 0 || j < 0 || i >= W || j >= D) return 99; const d = dist[i * D + j]; return d > 1e8 ? 99 : d; };
  return (h._df = at);
}

/* The computer player: tries a fan of putts and keeps the one that ends closest to the cup. */
export function botShot(h, from, skill) {
  const at = distField(h), score = r => r.sunk ? -1 : r.water ? 50 : at(r.end[0], r.end[1]);
  let best = null;
  const tryShot = (a, p) => { const r = simulate(h, from, a, p), s = score(r); if (!best || s < best.s) best = { a, p, s }; };
  const toCup = Math.atan2(h.cup[1] - from[1], h.cup[0] - from[0]);
  for (let k = 0; k < 48; k++) for (const p of [0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.92]) tryShot(toCup + k * Math.PI * 2 / 48, p);
  for (let k = 0; k < 24; k++) tryShot(best.a + (Math.random() - 0.5) * 0.12, Math.max(0.05, Math.min(1, best.p + (Math.random() - 0.5) * 0.12)));
  const s = skill == null ? 0.7 : skill, n = () => (Math.random() + Math.random() + Math.random() - 1.5);
  return { a: best.a + n() * 0.16 * (1 - s), p: Math.max(0.05, Math.min(1, best.p * (1 + n() * 0.25 * (1 - s)))) };
}

/* Bean bag toss physics. Shared by the host (who simulates every throw) and the tests.
   World: metres, y up. The thrower stands at z = 0 and throws toward -z.
   The board is a slanted 0.61 × 1.22 m plank, front edge FRONT_H high at z = Z_FRONT,
   back edge BACK_H high. The hole is 15 cm across, 23 cm from the back edge. */
export const W = 0.61, L = 1.22, FRONT_H = 0.09, BACK_H = 0.31, Z_FRONT = -7.6;
export const SIN = (BACK_H - FRONT_H) / L, COS = Math.sqrt(1 - SIN * SIN);
export const HOLE_S = L - 0.23, HOLE_R = 0.076, BAG = 0.15, BAG_R = 0.075;
export const RELEASE = [0, 1.0, -0.45], LAUNCH = 30 * Math.PI / 180;
const G = 9.81, DT = 1 / 240, MU = 0.62, MU_GRASS = 2.2;
export const speedFor = p => 5.2 + 5.8 * Math.max(0, Math.min(1, p));

/* board coords (u across, s up the slope) <-> world */
export const surfY = s => FRONT_H + s * SIN;
export const toWorld = (u, s, lift = 0) => [u, surfY(s) + lift * COS, Z_FRONT - s * COS + lift * SIN];
export const onBoard = (u, s) => Math.abs(u) <= W / 2 && s >= 0 && s <= L;

/* bags: [{ id, st: 'board'|'hole'|'grass', u, s, x, z }]   (u,s on the board; x,z on the grass)
   Throws a new bag `id`. Returns { bags, paths, result } where paths[id] = [x,y,z, …] at 60 fps
   for every bag that moved, and result is 'hole' | 'board' | 'grass' for the thrown bag. */
export function simulate(bagsIn, id, yaw, power) {
  const bags = bagsIn.map(b => ({ ...b, vu: 0, vs: 0, gvx: 0, gvz: 0 }));
  const v = speedFor(power), h = v * Math.cos(LAUNCH);
  let x = RELEASE[0], y = RELEASE[1], z = RELEASE[2];
  let vx = Math.sin(yaw) * h, vy = v * Math.sin(LAUNCH), vz = -Math.cos(yaw) * h;
  const paths = { [id]: [] }, rec = {}; let frame = 0, t = 0;
  const pushFrame = () => {
    for (const k in paths) {
      const b = k === id ? null : bags.find(q => q.id === k);
      if (k === id && rec.fly) paths[k].push(x, y, z);
      else { const bb = k === id ? me : b; const p = bb.st === 'grass' ? [bb.x, 0.02, bb.z] : bb.st === 'hole' ? toWorld(bb.u, bb.s, -0.12) : toWorld(bb.u, bb.s, 0.02); paths[k].push(...p); }
    }
  };
  const me = { id, st: 'air', u: 0, s: 0, vu: 0, vs: 0, x: 0, z: 0 };
  rec.fly = true;
  // flight
  let landed = null;
  for (let i = 0; i < 240 * 4; i++) {
    const nx = x + vx * DT, ny = y + vy * DT - 0.5 * G * DT * DT, nz = z + vz * DT; vy -= G * DT;
    const s = (Z_FRONT - nz) / COS;
    if (s >= 0 && s <= L && Math.abs(nx) <= W / 2 + 0.03 && ny <= surfY(s) + 0.025) { x = nx; y = surfY(s) + 0.025; z = nz; landed = { u: nx, s }; break; }
    // hits the front face of the board (below the top edge)
    if (nz <= Z_FRONT && z > Z_FRONT && Math.abs(nx) <= W / 2 && ny < FRONT_H) { x = nx; y = Math.max(0.02, ny); z = Z_FRONT + 0.08; landed = { front: true }; break; }
    if (ny <= 0.02) { x = nx; y = 0.02; z = nz; landed = { grass: true }; break; }
    x = nx; y = ny; z = nz; t += DT;
    if (t * 60 >= frame) { pushFrame(); frame++; }
  }
  rec.fly = false;
  // after landing
  if (landed && landed.u !== undefined && Math.abs(landed.u) <= W / 2) {
    me.st = 'board'; me.u = landed.u; me.s = landed.s;
    const along = vx * 0 + vy * SIN - vz * COS;           // velocity along the slope (up = +)
    me.vs = along * 0.32; me.vu = vx * 0.32;
    if (Math.hypot(me.u, me.s - HOLE_S) < HOLE_R * 0.95) { me.st = 'hole'; me.vs = me.vu = 0; me.drop = true; }
  } else {
    me.st = 'grass'; me.x = x; me.z = landed && landed.front ? Z_FRONT + 0.12 : z;
    if (!(landed && landed.front) && me.z < Z_FRONT && me.z > Z_FRONT - L * COS - 0.05 && Math.abs(me.x) < W / 2 + 0.09) me.x = (me.x < 0 ? -1 : 1) * (W / 2 + 0.09);
    me.gvx = landed && landed.front ? 0 : vx * 0.35; me.gvz = landed && landed.front ? 0.3 : vz * 0.35;
  }
  bags.push(me);
  // slide everything that moves (bags on the board can be knocked)
  const moving = new Set([id]);
  for (let i = 0; i < 240 * 4; i++) {
    let any = false;
    for (const b of bags) {
      if (b.st === 'grass' && (b.gvx || b.gvz)) {
        const sp = Math.hypot(b.gvx, b.gvz), dec = MU_GRASS * G * DT;
        if (sp <= dec) { b.gvx = b.gvz = 0; } else { b.gvx *= 1 - dec / sp; b.gvz *= 1 - dec / sp; any = true; }
        const pz = b.z; b.x += b.gvx * DT; b.z += b.gvz * DT;
        // a bag sliding on the grass stops against the board's front
        if (pz >= Z_FRONT + 0.1 && b.z < Z_FRONT + 0.1 && Math.abs(b.x) < W / 2 + 0.06) { b.z = Z_FRONT + 0.1; b.gvx = b.gvz = 0; }
        continue;
      }
      if (b.st !== 'board' || (!b.vs && !b.vu)) continue;
      const sp = Math.hypot(b.vu, b.vs);
      // gravity pulls down the slope, friction opposes motion
      b.vs -= G * SIN * DT;
      const fr = MU * G * COS * DT, sp2 = Math.hypot(b.vu, b.vs);
      if (sp2 <= fr) { b.vu = b.vs = 0; } else { b.vu *= 1 - fr / sp2; b.vs *= 1 - fr / sp2; any = true; }
      b.u += b.vu * DT; b.s += b.vs * DT; moving.add(b.id);
      const dh = Math.hypot(b.u, b.s - HOLE_S);
      if (dh < HOLE_R * (sp < 0.9 ? 0.85 : sp < 1.8 ? 0.6 : 0.35)) { b.st = 'hole'; b.vu = b.vs = 0; continue; }
      if (!onBoard(b.u, b.s)) {   // slid off: lands on the grass next to the board
        const [wx, , wz] = toWorld(Math.max(-W / 2, Math.min(W / 2, b.u)), Math.max(0, Math.min(L, b.s)));
        b.st = 'grass'; b.x = wx + Math.sign(b.u) * (Math.abs(b.u) > W / 2 ? 0.12 : 0); b.z = b.s > L ? wz - 0.18 : b.s < 0 ? Z_FRONT + 0.12 : wz;
        b.gvx = b.gvz = 0; b.vu = b.vs = 0; continue;
      }
    }
    // bag-on-bag knocks
    const on = bags.filter(b => b.st === 'board');
    for (let a = 0; a < on.length; a++) for (let c = a + 1; c < on.length; c++) {
      const A = on[a], B = on[c], du = B.u - A.u, ds = B.s - A.s, d = Math.hypot(du, ds), min = BAG * 0.85;
      if (d >= min || d === 0) continue;
      const nu = du / d, ns = ds / d, rel = (A.vu - B.vu) * nu + (A.vs - B.vs) * ns;
      if (rel > 0) { const j = rel * 0.75; A.vu -= j * nu; A.vs -= j * ns; B.vu += j * nu; B.vs += j * ns; moving.add(A.id); moving.add(B.id); any = true; }
      const push = (min - d) / 2; moving.add(A.id); moving.add(B.id); A.u -= nu * push; A.s -= ns * push; B.u += nu * push; B.s += ns * push;
    }
    for (const k of moving) if (!paths[k]) { paths[k] = []; const b = bags.find(q => q.id === k); for (let f = 0; f < frame; f++) paths[k].push(...(b.st === 'board' ? toWorld(b.u, b.s, 0.02) : [b.x, 0.02, b.z])); }
    t += DT;
    if (t * 60 >= frame) { pushFrame(); frame++; }
    if (!any) break;
  }
  pushFrame(); pushFrame();
  // bags knocked in the hole or off simply stay where they ended
  const out = bags.map(b => { const o = { id: b.id, st: b.st === 'air' ? 'grass' : b.st }; if (o.st === 'grass') { o.x = +b.x.toFixed(3); o.z = +b.z.toFixed(3); } else { o.u = +b.u.toFixed(3); o.s = +b.s.toFixed(3); } return o; });
  for (const k in paths) paths[k] = paths[k].map(n => Math.round(n * 1000));
  return { bags: out, paths, result: out.find(b => b.id === id).st };
}

export const pointsFor = (bags, owner) => bags.reduce((a, b) => a + (owner(b.id) ? (b.st === 'hole' ? 3 : b.st === 'board' ? 1 : 0) : 0), 0);

/* computer thrower: tries a spread of throws, scores them, then adds a shaky hand */
export function botThrow(bags, id, mine, skill, rnd = Math.random) {
  let best = { a: 0, p: 0.6, v: -1e9 };
  for (let ai = -4; ai <= 4; ai++) for (let pi = 0; pi <= 30; pi++) {
    const a = ai * 0.006, p = 0.45 + pi * 0.009;
    const r = simulate(bags, id, a, p);
    const v = pointsFor(r.bags, mine) - pointsFor(r.bags, k => !mine(k) && k !== id) * 0.6 + (r.result === 'board' ? -Math.abs(r.bags.find(b => b.id === id).s - HOLE_S) * 0.5 : 0);
    if (v > best.v) best = { a, p, v };
  }
  const n = 1 - skill, g = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  return { a: best.a + g() * 0.06 * n, p: Math.max(0, Math.min(1, best.p + g() * 0.16 * n)) };
}

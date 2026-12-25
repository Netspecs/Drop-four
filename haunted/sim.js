/* Haunted House — the night itself, run on the host's phone. No drawing in here.
   Everyone stands in the middle of the room. A ghost is { a: direction, d: distance, h: height }.
   Directions are radians: 0 is the fireplace, growing to the right. */
export const HOURS = ['Midnight', '1 AM', '2 AM', '3 AM', '4 AM', '5 AM'];
export const WALL = 8.4, REACH = 1.35, EYE = 1.6, BEAM = 0.135;
export const KINDS = {
  boo:   { hp: 1.0, v: 1.0,  r: 0.55 },
  zip:   { hp: 0.4, v: 1.75, r: 0.38 },      // small and quick
  sneak: { hp: 0.8, v: 0.85, r: 0.55 },      // hard to see until a light finds it
  big:   { hp: 3.2, v: 0.5,  r: 1.05 },      // slow, wants more than one light
  spark: { hp: 0.7, v: 0,    r: 0.35 }       // friendly firefly jar: light it up to relight a candle
};
export const LEVELS = { gentle: { v: 0.62, gap: 1.45, candles: 7 }, spooky: { v: 1, gap: 1, candles: 5 } };
export const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };

export function newNight(level) {
  const L = LEVELS[level] ? level : 'gentle';
  return { level: L, hour: -1, t: 0, rest: 2.5, todo: [], gap: 0, ghosts: [], candles: LEVELS[L].candles, max: LEVELS[L].candles, uid: 0, got: {}, over: '' };
}
function plan(hour, n, rnd) {
  const count = Math.round([6, 8, 10, 10, 13, 14][hour] * (0.45 + 0.55 * n)), list = [];
  for (let i = 0; i < count; i++) {
    const x = rnd();
    list.push(hour >= 1 && x < 0.24 ? 'zip' : hour >= 2 && x < 0.24 + 0.05 * hour ? 'sneak' : 'boo');
  }
  if (hour === 3) list.push('big');
  if (hour === 5) { list.splice(Math.floor(list.length / 2), 0, 'big'); list.push('big'); }
  return list;
}
/* How far a light is off a ghost, in radians. */
export function off(yaw, pitch, g) {
  const el = Math.atan2(g.h - EYE, g.d), c1 = Math.cos(pitch), c2 = Math.cos(el);
  return Math.acos(Math.max(-1, Math.min(1, c1 * c2 * Math.cos(wrap(yaw - g.a)) + Math.sin(pitch) * Math.sin(el))));
}
/* Is this light on that ghost? */
export const lights = (aim, g) => off(aim.y, aim.p, g) < BEAM + Math.atan(KINDS[g.k].r / g.d) * 0.55;

function spawn(S, k, rnd) {
  let a = rnd() * Math.PI * 2 - Math.PI;                                   // not on top of another one that is still far off
  for (let i = 0; i < 8 && S.ghosts.some(g => g.d > 5 && Math.abs(wrap(g.a - a)) < 0.5); i++) a = rnd() * Math.PI * 2 - Math.PI;
  const g = { id: ++S.uid, k, a, d: k === 'spark' ? 4.2 : WALL, h: k === 'big' ? 2 : 1.3 + rnd() * 1.4, hp: KINDS[k].hp, max: KINDS[k].hp, age: 0, w: rnd() * 6.28, dir: rnd() < 0.5 ? -1 : 1, by: {}, lit: 0 };
  if (k === 'big') g.hp = g.max = KINDS.big.hp * (0.75 + 0.35 * S.n);
  S.ghosts.push(g); return g;
}
/* One step. aims: { playerId: { y, p } }. Returns what happened, for sounds and banners. */
export function step(S, dt, aims, rnd = Math.random) {
  const ev = [], L = LEVELS[S.level], ids = Object.keys(aims), n = S.n = Math.max(1, ids.length);
  if (S.over) return ev;
  S.t += dt;
  if (S.rest > 0) {
    S.rest -= dt;
    if (S.rest <= 0) {
      S.hour++; S.todo = plan(S.hour, n, rnd); S.gap = 0.8; S.jar = false;
      ev.push({ e: 'hour', hour: S.hour });
    }
  } else {
    S.gap -= dt;
    if (S.todo.length && S.gap <= 0) {
      const k = S.todo.shift(), g = spawn(S, k, rnd);
      S.gap = (2.7 - 0.2 * S.hour) * L.gap / (0.4 + 0.6 * n) * (0.8 + rnd() * 0.4);
      ev.push({ e: 'come', id: g.id, k, a: g.a });
    }
    if (!S.jar && S.candles < S.max && S.hour >= 0 && S.todo.length < 6) { S.jar = true; const g = spawn(S, 'spark', rnd); ev.push({ e: 'come', id: g.id, k: 'spark', a: g.a }); }
  }
  for (const g of S.ghosts) {
    const K = KINDS[g.k]; g.age += dt;
    let on = 0; for (const id of ids) if (g.age > 0.45 && lights(aims[id], g)) { on++; g.by[id] = S.t; }
    g.lit = on;
    if (on) g.hp -= dt * on; else if (g.k !== 'spark') g.hp = Math.min(g.max, g.hp + dt * 0.18);
    if (g.k === 'spark') { g.a = wrap(g.a + g.dir * dt * 0.28); g.h = 1.7 + Math.sin(g.age * 1.7) * 0.45; }
    else {
      const v = K.v * L.v * (0.82 + 0.05 * Math.max(0, S.hour)) * (on ? 0.12 : 1) * Math.min(1, g.age / 1.2);
      g.d -= v * dt;
      if (!on) g.a = wrap(g.a + Math.sin(g.age * 1.3 + g.w) * dt * (g.k === 'zip' ? 0.35 : 0.13));
      g.h += Math.sin(g.age * 2 + g.w) * dt * 0.25 + ((g.k === 'big' ? 1.8 : 1.6) - g.h) * dt * 0.08;
    }
  }
  S.ghosts = S.ghosts.filter(g => {
    if (g.hp <= 0) {
      const by = ids.filter(id => g.by[id] !== undefined && S.t - g.by[id] < 0.7);
      if (g.k === 'spark') { S.candles = Math.min(S.max, S.candles + 1); ev.push({ e: 'relight', id: g.id, a: g.a, d: g.d, h: g.h, by }); return false; }
      for (const id of by) S.got[id] = (S.got[id] || 0) + (g.k === 'big' ? 3 : 1);
      ev.push({ e: 'poof', id: g.id, k: g.k, a: g.a, d: g.d, h: g.h, by }); return false;
    }
    if (g.k === 'spark') return g.age < 14;
    if (g.d <= REACH) { S.candles = Math.max(0, S.candles - 1); ev.push({ e: 'boo', id: g.id, k: g.k, a: g.a }); return false; }
    return true;
  });
  if (S.candles <= 0) { S.over = 'lost'; S.ghosts = []; ev.push({ e: 'over' }); }
  else if (S.rest <= 0 && !S.todo.length && !S.ghosts.some(g => g.k !== 'spark')) {
    S.ghosts = [];
    if (S.hour >= HOURS.length - 1) { S.over = 'won'; ev.push({ e: 'over' }); }
    else { S.rest = 4; ev.push({ e: 'clear', hour: S.hour }); }
  }
  return ev;
}
/* A stand-in player for tests: turns toward the nearest ghost at a human pace. */
export function autoAim(S, aim, dt, speed = 2.2) {
  const g = S.ghosts.filter(g => g.age > 0.4 && g.k !== 'spark').sort((x, y) => (x.d + Math.abs(wrap(x.a - aim.y)) * 1.2) - (y.d + Math.abs(wrap(y.a - aim.y)) * 1.2))[0] || S.ghosts[0];
  if (!g) return;
  const m = speed * dt, dy = wrap(g.a - aim.y), dp = Math.atan2(g.h - EYE, g.d) - aim.p;
  aim.y = wrap(aim.y + Math.max(-m, Math.min(m, dy))); aim.p += Math.max(-m, Math.min(m, dp));
}

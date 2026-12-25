/* Five Dice — scoring and the computer player. No page code in here. */
export const CATS = [
  { k: 'n1', name: 'Ones' }, { k: 'n2', name: 'Twos' }, { k: 'n3', name: 'Threes' }, { k: 'n4', name: 'Fours' }, { k: 'n5', name: 'Fives' }, { k: 'n6', name: 'Sixes' },
  { k: 'three', name: '3 alike', tip: 'sum' }, { k: 'four', name: '4 alike', tip: 'sum' }, { k: 'house', name: 'Full house', tip: '25' },
  { k: 'small', name: 'Small run', tip: '30' }, { k: 'big', name: 'Big run', tip: '40' }, { k: 'five', name: 'Five alike', tip: '50' }, { k: 'any', name: 'Any roll', tip: 'sum' }
];
export const KEYS = CATS.map(c => c.k), BONUS_AT = 63, BONUS = 35, EXTRA = 100;
const counts = d => { const c = [0, 0, 0, 0, 0, 0, 0]; for (const x of d) c[x]++; return c; };
/* wild: five alike whose own number box is already used, so it may fill a full house or a run at full score */
export function score(k, d, wild) {
  const c = counts(d), sum = d.reduce((a, b) => a + b, 0), top = Math.max(...c);
  if (k[0] === 'n') return c[+k[1]] * +k[1];
  if (k === 'any') return sum;
  if (k === 'three') return top >= 3 ? sum : 0;
  if (k === 'four') return top >= 4 ? sum : 0;
  if (k === 'five') return top === 5 ? 50 : 0;
  if (wild) return { house: 25, small: 30, big: 40 }[k];
  if (k === 'house') return c.includes(3) && c.includes(2) ? 25 : 0;
  let run = 0, best = 0; for (let i = 1; i <= 6; i++) { run = c[i] ? run + 1 : 0; best = Math.max(best, run); }
  return k === 'small' ? (best >= 4 ? 30 : 0) : best >= 5 ? 40 : 0;
}
export const isFive = d => d[0] > 0 && d.every(x => x === d[0]);
export const wildFor = (card, d) => isFive(d) && card['n' + d[0]] !== undefined;
export const upper = card => [1, 2, 3, 4, 5, 6].reduce((s, i) => s + (card['n' + i] || 0), 0);
export function totals(card, extra) {
  const up = upper(card), bonus = up >= BONUS_AT ? BONUS : 0, more = (extra || 0) * EXTRA;
  return { up, bonus, more, total: KEYS.reduce((s, k) => s + (card[k] || 0), 0) + bonus + more };
}

/* ---------- computer player: works out the best dice to keep for the rolls it has left ---------- */
const HANDS = [], ID = new Map();
(function gen(p, from) { if (p.length === 5) { ID.set(p.join(''), HANDS.length); HANDS.push(p.slice()); return; } for (let i = from; i <= 6; i++) { p.push(i); gen(p, i); p.pop(); } })([], 1);
const FACT = [1, 1, 2, 6, 24, 120], ROLLS = [[[[], 1]]];
for (let n = 1; n <= 5; n++) { const o = []; (function gen(p, from) { if (p.length === n) { let w = FACT[n]; for (const c of counts(p)) w /= FACT[c]; o.push([p.slice(), w / 6 ** n]); return; } for (let i = from; i <= 6; i++) { p.push(i); gen(p, i); p.pop(); } })([], 1); ROLLS.push(o); }
const KEEPS = new Map();              // kept dice -> [[hand index, chance], ...]
function outcomes(keep) { const k = keep.join(''); let o = KEEPS.get(k); if (!o) { o = ROLLS[5 - keep.length].map(([r, w]) => [ID.get([...keep, ...r].sort().join('')), w]); KEEPS.set(k, o); } return o; }
const PAR = { n1: 2, n2: 5, n3: 8.5, n4: 12, n5: 15.5, n6: 19, three: 21.5, four: 13, house: 22.5, small: 29.5, big: 32.5, five: 16, any: 22 };
export function bestBox(card, d) {
  const wild = wildFor(card, d); let best = null, bv = -1e9;
  for (const k of KEYS) if (card[k] === undefined) { const s = score(k, d, wild), v = s - PAR[k] + (k[0] === 'n' ? (s - 3 * +k[1]) * 0.45 : 0); if (v > bv) { bv = v; best = k; } }
  return { k: best, v: bv + (isFive(d) && card.five === 50 ? EXTRA : 0) };
}
function keepBest(hand, V) {
  let bv = -1e9, bk = null; const seen = new Set();
  for (let m = 31; m >= 0; m--) { const keep = hand.filter((_, i) => m >> i & 1), key = keep.join(''); if (seen.has(key)) continue; seen.add(key); let v = 0; for (const [id, w] of outcomes(keep)) v += w * V[id]; if (v > bv + 1e-9) { bv = v; bk = keep; } }
  return [bk, bv];
}
/* Which dice to keep, with `left` rolls to go: an array of five true/false. */
export function hold(card, d, left) {
  let V = HANDS.map(h => bestBox(card, h).v);
  if (left > 1) V = HANDS.map(h => keepBest(h, V)[1]);
  const [keep] = keepBest(d.slice().sort(), V), need = keep.slice();
  return d.map(x => { const i = need.indexOf(x); if (i < 0) return false; need.splice(i, 1); return true; });
}

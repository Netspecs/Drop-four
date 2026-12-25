/* Netspecs Game Night — shared two-player game: one move list on both phones.
   Sits on shared/link.js, which finds the other phone and keeps the line alive.
   Game state is { g: round number, moves: [...] }. The host is player 1.
   Each side sends its whole state; the longer valid move list wins,
   and on any disagreement the guest follows the host.
   A third person who opens the link waits, and gets in when the seat is free. */
window.GameNet = function (opts) {
  const MAX = opts.maxMoves || 200;
  const n = { state: { g: 0, moves: [] }, isHost: false, code: '', active: false, status: '',
              myName: '', oppName: '', lastName: '', waiting: [], isRoom: false, max: 2, min: 2 };
  let seat = null, seatId = '';          // host: the friend who has the second seat
  const waiters = new Map();             // host: conn -> { id, name }
  const fire = () => { if (opts.onChange) opts.onChange(); if (GN.paint) GN.paint(n); };
  const cut = (s, k) => typeof s === 'string' ? s.replace(/[\u0000-\u001f]/g, '').slice(0, k) : '';
  const L = GameLink({
    status: s => { n.status = s; n.code = L.code; n.active = L.active; fire(); },
    up: () => { L.send(L.conn, { t: 'hello', id: GN.id, name: n.myName }); },
    msg: onData,
    down: c => {
      if (n.isHost) { waiters.delete(c); if (c === seat) { seat = null; n.oppName = ''; admit(); } n.waiting = names(); }
      else { seated = false; n.oppName = ''; }
      fire();
    },
    save: () => ({ state: n.state, seatId, lastName: n.lastName }),
    crew: () => [n.oppName, ...names()].filter(Boolean)
  });
  let seated = false;                    // guest: the host has given me the seat
  const names = () => [...waiters.values()].map(w => w.name);

  n.link = () => location.origin + location.pathname + '?g=' + n.code;
  n.ready = () => typeof Peer !== 'undefined';
  n.connected = () => n.isHost ? !!(seat && seat.open) : seated && L.up();
  /* The host can look at the board and make the first move before the friend is in. */
  n.open = () => n.isHost ? n.active : n.connected();
  n.waitText = () => 'Waiting for ' + (n.lastName || 'your friend') + '…';
  const other = () => n.isHost ? seat : L.conn;
  const send = o => { if (n.connected()) L.send(other(), o); };
  const mine = () => ({ t: 'state', g: n.state.g, moves: n.state.moves });
  n.push = st => { n.state = st; send(mine()); if (n.isHost) L.remember(); fire(); };

  function sit(c, who) {                 // host: this phone gets the second seat
    waiters.delete(c); if (seat && seat !== c) L.drop(seat);
    seat = c; seatId = who.id; n.oppName = n.lastName = who.name; n.waiting = names(); n.status = '';
    L.send(c, { t: 'seat', name: n.myName }); L.send(c, mine()); L.remember(); fire();
  }
  function admit() { if (!seat) for (const [c, who] of waiters) if (c.open && who.id !== seatId) { setTimeout(() => { if (!seat && c.open && waiters.has(c)) sit(c, who); }, 8000); return; } }

  function onData(c, d) {
    if (n.isHost) {
      if (d.t === 'hello') {
        const who = { id: cut(d.id, 20), name: cut(d.name, 16) || 'Friend' }; if (!who.id) return;
        if (!seat || !seat.open || who.id === seatId) return sit(c, who);          // same phone coming back takes its own seat
        waiters.set(c, who); n.waiting = names();
        L.send(c, { t: 'wait', why: n.myName + ' and ' + n.oppName + ' are playing. You’ll go in when the seat is free or when they pick the next game.' }); fire(); return;
      }
      if (d.t === 'leave') { if (c === seat) { seat = null; seatId = ''; n.oppName = n.lastName = ''; for (const [w, who] of waiters) if (w.open) { sit(w, who); break; } } waiters.delete(c); n.waiting = names(); L.drop(c); fire(); return; }
      if (c !== seat) return;
    } else {
      if (d.t === 'seat') { seated = true; n.oppName = cut(d.name, 16) || 'Friend'; n.status = ''; L.send(c, mine()); fire(); return; }
      if (d.t === 'wait') { seated = false; n.status = cut(d.why, 160); fire(); return; }
      if (d.t === 'hostleft') { seated = false; n.oppName = ''; n.status = 'The host is picking the next game. Stay on this screen and you’ll go along by yourself.'; fire(); return; }
    }
    if (d.t !== 'state') return;
    const g = Number.isInteger(d.g) && d.g >= 0 ? d.g : -1;
    const m = Array.isArray(d.moves) ? d.moves.slice(0, MAX).filter(Number.isInteger) : null;
    if (g < 0 || !m) return;
    const cur = n.state, prefix = cur.moves.every((v, i) => m[i] === v);
    if (g > cur.g || (g === cur.g && m.length > cur.moves.length && prefix) || (!n.isHost && g === cur.g && !prefix)) {
      const reset = g !== cur.g || !prefix;
      n.state = { g, moves: m };
      if (reset && opts.onReset) opts.onReset();
      if (n.isHost) L.remember();
      fire();
    } else if (n.isHost && (g < cur.g || m.length < cur.moves.length)) L.send(c, mine());
  }

  n.host = name => {
    const saved = GN.resume || (GN.reuse ? GN.reuse() : null); GN.resume = null;
    n.myName = name || ''; n.isHost = true; n.active = true; n.oppName = n.lastName = ''; seat = null; seatId = ''; waiters.clear(); n.waiting = [];
    n.state = { g: 0, moves: [] }; n.resumed = false;
    const s = saved && saved.save && saved.save.state;
    if (s && Number.isInteger(s.g) && Array.isArray(s.moves)) { n.state = { g: s.g, moves: s.moves.slice(0, MAX).filter(Number.isInteger) }; seatId = cut(saved.save.seatId, 20); n.lastName = seatId ? cut(saved.save.lastName, 16) : ''; n.resumed = true; }
    L.host(saved); n.code = L.code; fire();
  };
  n.join = (code, name) => {
    n.myName = name || ''; n.isHost = false; n.active = true; n.code = code; n.oppName = ''; seated = false;
    n.state = { g: 0, moves: [] }; L.join(code);
  };
  n.leave = () => { L.leave(); n.active = false; seat = null; seatId = ''; seated = false; n.oppName = ''; n.status = ''; waiters.clear(); n.waiting = []; if (GN.paint) GN.paint(n); };
  return n;
};

/* Small helpers shared by game pages */
window.GameUI = {
  inviteCode: () => GN.inviteCode(),
  getName() { try { return localStorage.getItem('gn-name') || localStorage.getItem('d4name') || ''; } catch (e) { return ''; } },
  saveName(v) { try { localStorage.setItem('gn-name', v); } catch (e) {} },
  share: () => GN.share()
};

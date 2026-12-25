/* Netspecs Game Night — rooms for 2-6 players with private hands.
   The host's phone is the table: it holds the full game, checks every action,
   and sends each player only what that player may see (their own "view").
   Sits on shared/link.js, which finds the other phones and keeps the line alive.

   Host side:   GameRoom({ prefix, maxPlayers, onChange, onAction(pid, a), onPlayers(), viewFor(pid), onEmit(d),
                           canJoin(), playing(), inviteAt: CSS for the small Invite button, save() -> plain JSON, load(saved) })
                canJoin says whether a new friend may sit down now. A game that takes people in mid-game
                gives playing(), so someone who leaves keeps their place in the turn order.
                room.emit(d) sends a one-off message to every phone (and to the host's own onEmit)
   Everyone:    room.host(name) / room.join(code, name) / room.act(action) / room.leave()
                room.host(name, { local: true }) plays on this phone only (practice, vs computer)
                room.players  -> [{ id, name, connected, bot, host }]
                room.waiting  -> names of people who came after the start; they're in from the next game
                room.view     -> the latest view for this phone (host: viewFor(room.me))
   save/load let the host's page pick the game up again after a reload.            */
window.GameRoom = function (opts) {
  const MAX = opts.maxPlayers || 6;
  const r = { me: GN.id, isHost: false, active: false, code: '', name: '', status: '', players: [], waiting: [], view: null, meta: null, local: false, isRoom: true, idle: opts.idle || null, ownInvite: !!opts.ownInvite, inviteAt: opts.inviteAt || '', max: MAX, min: 2 };
  const table = new Map();     // host only: id -> { id, name, conn, connected, bot }
  const waiters = new Map();   // host only: id -> { id, name, conn }
  let botN = 0;
  const fire = () => { if (opts.onChange) opts.onChange(); if (GN.paint) GN.paint(r); };
  const clean = (s, n) => typeof s === 'string' ? s.replace(/[\u0000-\u001f]/g, '').slice(0, n) : '';
  const L = GameLink({
    status: s => { r.status = s; r.code = L.code; if (!L.active) r.active = false; fire(); },
    up: c => { L.send(c, { t: 'join', id: GN.id, name: r.name }); },
    msg: (c, d) => r.isHost ? onHostData(c, d) : onGuestData(c, d),
    down: c => {
      if (!r.isHost) return fire();
      for (const [id, w] of waiters) if (w.conn === c) { waiters.delete(id); listWaiting(); }
      for (const p of table.values()) if (p.conn === c) { p.connected = false; p.conn = null; changed(); }
    },
    save: () => ({ players: [...table.values()].map(p => ({ id: p.id, name: p.name, bot: !!p.bot })), game: opts.save ? opts.save() : null }),
    crew: () => [...[...table.values()].filter(p => !p.bot && p.id !== GN.id), ...waiters.values()].map(p => p.name)
  });
  r.ready = () => typeof Peer !== 'undefined';
  r.link = () => location.origin + location.pathname + '?g=' + r.code;
  r.connected = () => r.isHost ? r.active : L.up();
  /* People who can play right now: on the line, or a computer. */
  r.here = () => r.players.filter(p => p.connected || p.bot).length;

  /* For games that take people in mid-game. ids: the players in the running game.
     alone: nobody else is in it (someone whose line dropped still counts; someone who left doesn't).
     newcomers: friends who are here but not in it yet. gone: this player left for good. */
  r.alone = ids => !r.players.some(p => p.id !== r.me && ids.includes(p.id) && !p.left);
  r.newcomers = ids => r.players.filter(p => p.connected && !p.bot && !ids.includes(p.id)).map(p => p.id);
  r.gone = id => { const p = r.players.find(x => x.id === id); return !p || !!p.left; };

  /* ---------- host ---------- */
  function listPlayers() { r.players = [...table.values()].map(p => ({ id: p.id, name: p.name, connected: p.connected, bot: !!p.bot, left: !!p.left, host: p.id === GN.id })); }
  function listWaiting() { r.waiting = [...waiters.values()].map(w => w.name); fire(); }
  function changed() { listPlayers(); if (opts.onPlayers) opts.onPlayers(); r.broadcast(); }
  r.broadcast = () => {
    if (!r.isHost) return;
    listPlayers();
    for (const p of table.values()) if (!p.bot && p.conn) L.send(p.conn, { t: 'view', v: opts.viewFor(p.id), players: r.players, you: p.id, meta: r.meta });
    if (!r.local) L.remember();
    r.view = opts.viewFor(GN.id); fire();
  };
  /* One-off message from the host to every phone (replays, live positions). Not stored:
     a phone that is offline at that moment misses it. Host's own onEmit runs too. */
  r.emit = d => {
    if (!r.isHost) return;
    for (const p of table.values()) if (!p.bot && p.conn) L.send(p.conn, { t: 'emit', d });
    if (opts.onEmit) opts.onEmit(d);
  };
  r.addBot = name => {
    if (!r.isHost || table.size >= MAX) return null;
    const id = 'bot-' + (++botN) + '-' + GN.rand(4);
    table.set(id, { id, name: name || 'Computer', conn: null, connected: true, bot: true });
    changed(); return id;
  };
  r.removePlayer = id => {
    if (!r.isHost || id === GN.id) return;
    const p = table.get(id); if (!p) return;
    table.delete(id); if (p.conn) { const c = p.conn; L.send(c, { t: 'reject', why: 'You were removed from the game.' }); setTimeout(() => L.drop(c), 300); }
    changed();
  };
  r.host = (name, o) => {
    const saved = GN.resume || (o && o.local ? null : (GN.reuse ? GN.reuse() : null)); GN.resume = null;
    r.name = clean(name, 16) || 'Player'; r.isHost = true; r.active = true; r.local = !!(o && o.local); r.waiting = []; waiters.clear(); r.resumed = false;
    table.clear(); table.set(GN.id, { id: GN.id, name: r.name, conn: null, connected: true });
    if (r.local) { r.code = ''; r.status = ''; r.broadcast(); return; }
    if (saved && saved.save) {
      for (const p of Array.isArray(saved.save.players) ? saved.save.players.slice(0, MAX) : []) if (p && p.id && p.id !== GN.id) table.set(p.id, { id: p.id, name: clean(p.name, 16) || 'Player', conn: null, connected: !!p.bot, bot: !!p.bot });
      listPlayers(); r.resumed = true;
      if (opts.load && saved.save.game) try { opts.load(saved.save.game); } catch (e) {}
    }
    L.host(saved); r.code = L.code; r.broadcast();
  };
  function seat(id, name, c) { waiters.delete(id); table.set(id, { id, name, conn: c, connected: true }); }
  /* Let people in who were waiting for the next game. */
  function admit() {
    let any = false;
    for (const w of [...waiters.values()]) if (table.size < MAX && w.conn.open) { seat(w.id, w.name, w.conn); any = true; }
    if (any) { listPlayers(); r.waiting = [...waiters.values()].map(w => w.name); }
    return any;
  }
  function onHostData(c, d) {
    if (d.t === 'join') {
      const id = clean(d.id, 20), name = clean(d.name, 16) || 'Player';
      if (!id || id === GN.id) return;
      const known = table.get(id);
      if (known) { const old = known.conn; known.conn = c; known.connected = true; known.left = false; known.name = name; if (old && old !== c) { L.send(old, { t: 'moved' }); setTimeout(() => L.drop(old), 300); } }
      else {
        const started = opts.canJoin && !opts.canJoin();
        if (started || table.size >= MAX) {
          waiters.set(id, { id, name, conn: c });
          L.send(c, { t: 'wait', why: started && table.size < MAX ? 'They’ve already started. Stay here and you’ll be in the next game.' : 'This game is full. Stay here and you’ll go in when there’s room or when they pick the next game.' });
          listWaiting();
          // two-player game: a friend who dropped off and doesn't come back gives up the seat to someone who is here
          if (MAX === 2) setTimeout(() => {
            const off = [...table.values()].find(p => !p.bot && p.id !== GN.id && !p.connected);
            if (r.active && off && waiters.has(id)) { table.delete(off.id); listPlayers(); admit(); changed(); }
          }, 15000);
          return;
        }
        seat(id, name, c);
      }
      changed(); return;
    }
    if (d.t === 'leave') {
      for (const [id, w] of waiters) if (w.conn === c) { waiters.delete(id); listWaiting(); }
      for (const p of table.values()) if (p.conn === c) {
        p.conn = null; p.connected = false; p.left = true;
        if (opts.playing ? !opts.playing() : !opts.canJoin || opts.canJoin() || MAX === 2) table.delete(p.id);      // mid-game in a bigger group they keep their seat, shown as away
        listPlayers(); if (!opts.canJoin || opts.canJoin()) admit();
        changed();
      }
      L.drop(c); return;
    }
    if (d.t === 'act') for (const p of table.values()) if (p.conn === c) { opts.onAction(p.id, d.a); return; }
  }

  /* ---------- guest ---------- */
  r.join = (code, name) => {
    r.name = clean(name, 16) || 'Player'; r.isHost = false; r.local = false; r.active = true; r.code = code; r.view = null; r.players = []; r.waiting = [];
    L.join(code);
  };
  function onGuestData(c, d) {
    if (d.t === 'emit') { if (opts.onEmit) opts.onEmit(d.d); return; }
    if (d.t === 'view') { r.view = d.v; r.players = Array.isArray(d.players) ? d.players : []; r.meta = d.meta && typeof d.meta === 'object' ? { count: Number.isInteger(d.meta.count) ? d.meta.count : -1 } : null; r.status = ''; fire(); }
    else if (d.t === 'wait') { r.status = clean(d.why, 160); fire(); }
    else if (d.t === 'hostleft') { r.view = null; r.players = []; r.status = 'The host is picking the next game. Stay on this screen and you’ll go along by yourself.'; fire(); }
    else if (d.t === 'moved') { L.leave(); r.active = false; r.status = 'You’re playing in another tab on this phone.'; fire(); }
    else if (d.t === 'reject') { L.leave(); r.active = false; r.status = clean(d.why, 80) || 'Couldn’t join that game.'; fire(); }
  }

  /* ---------- both ---------- */
  r.act = a => {
    if (!r.isHost) return L.send(L.conn, { t: 'act', a });
    if (a && (a.k === 'start' || a.k === 'again') && !r.local) {      // a new game starts with whoever is here now
      admit(); listPlayers();
      if (r.here() >= 2) for (const p of [...table.values()]) if (!p.bot && !p.connected) table.delete(p.id);
      listPlayers();
    }
    opts.onAction(GN.id, a);
  };
  r.leave = () => { if (!r.local) L.leave(); r.active = false; r.local = false; r.view = null; r.players = []; r.waiting = []; r.status = ''; r.meta = null; table.clear(); waiters.clear(); if (GN.paint) GN.paint(r); };
  return r;
};
